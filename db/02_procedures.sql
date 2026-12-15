-- Creates a draft content item without allowing callers to set its publication state.
CREATE OR ALTER PROCEDURE dbo.sp_CreateContent
    @title NVARCHAR(200), @type NVARCHAR(20), @author_doctor NVARCHAR(160), @cost_spent DECIMAL(12,2)=0,
    @slug NVARCHAR(200)=NULL, @summary NVARCHAR(500)=N'', @body NVARCHAR(MAX)=N'',
    @category NVARCHAR(80)=N'General Health', @tags NVARCHAR(500)=N'',
    @reading_minutes SMALLINT=1, @reviewed_by NVARCHAR(160)=N'Dr. A. Demo', @last_reviewed DATE=NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT dbo.Content(title,type,author_doctor,cost_spent,summary,body,category,tags,reading_minutes,reviewed_by,last_reviewed)
        VALUES(@title,@type,@author_doctor,@cost_spent,@summary,@body,@category,@tags,@reading_minutes,@reviewed_by,@last_reviewed);
        DECLARE @id INT=SCOPE_IDENTITY();
        UPDATE dbo.Content SET slug=COALESCE(@slug,CONCAT(N'content-',@id)) WHERE id=@id;
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Content',N'INSERT',CONVERT(NVARCHAR(100),@id),N'Draft created.');
        COMMIT; SELECT @id AS id;
    END TRY
    BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO
-- Updates draft metadata while preserving the database-managed publication state.
CREATE OR ALTER PROCEDURE dbo.sp_UpdateContent
    @id INT,@title NVARCHAR(200),@type NVARCHAR(20),@author_doctor NVARCHAR(160),@cost_spent DECIMAL(12,2),
    @slug NVARCHAR(200)=NULL, @summary NVARCHAR(500)=NULL, @body NVARCHAR(MAX)=NULL,
    @category NVARCHAR(80)=NULL, @tags NVARCHAR(500)=NULL, @reading_minutes SMALLINT=NULL,
    @reviewed_by NVARCHAR(160)=NULL, @last_reviewed DATE=NULL, @last_reviewed_supplied BIT=0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM dbo.Content WHERE id=@id) BEGIN ;THROW 51007,'Content was not found.',1; END;
        IF EXISTS(SELECT 1 FROM dbo.Content WHERE id=@id AND status=N'Published') BEGIN ;THROW 51008,'Published content cannot be edited in this prototype.',1; END;
        UPDATE dbo.Content
        SET title=@title,type=@type,author_doctor=@author_doctor,cost_spent=@cost_spent,
            slug=COALESCE(@slug,slug),summary=COALESCE(@summary,summary),body=COALESCE(@body,body),
            category=COALESCE(@category,category),tags=COALESCE(@tags,tags),
            reading_minutes=COALESCE(@reading_minutes,reading_minutes),
            reviewed_by=COALESCE(@reviewed_by,reviewed_by),
            last_reviewed=CASE WHEN @last_reviewed_supplied=1 THEN @last_reviewed ELSE last_reviewed END
        WHERE id=@id;
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Content',N'UPDATE',CONVERT(NVARCHAR(100),@id),N'Draft metadata updated.');
        COMMIT;
    END TRY
    BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO
-- Saves one content [rule] result and records the checklist edit atomically.
CREATE OR ALTER PROCEDURE dbo.sp_SaveComplianceCheck @content_id INT,@rule NVARCHAR(200),@passed BIT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM dbo.Content WHERE id=@content_id) BEGIN ;THROW 51006,'Content was not found.',1; END;
        UPDATE dbo.ComplianceChecks SET passed=@passed,checked_at=SYSUTCDATETIME() WHERE content_id=@content_id AND [rule]=@rule;
        IF @@ROWCOUNT=0 INSERT dbo.ComplianceChecks(content_id,[rule],passed) VALUES(@content_id,@rule,@passed);
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'ComplianceChecks',N'UPSERT',CONCAT(@content_id,N':',@rule),CONCAT(N'passed=',@passed));
        COMMIT;
    END TRY
    BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO
-- Captures a lead only after explicit consent and writes an audit record atomically.
CREATE OR ALTER PROCEDURE dbo.sp_CaptureLead
    @content_id INT, @name NVARCHAR(120), @email NVARCHAR(254), @consent_given BIT,
    @is_public BIT=1
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @consent_given <> 1 OR @consent_given IS NULL BEGIN ;THROW 51001, 'Consent is required to capture a lead.', 1; END;
        IF @is_public=1
        BEGIN
            DECLARE @today DATE=CONVERT(date,SYSUTCDATETIME()),@submission_count BIGINT,
                    @resource NVARCHAR(255),@lock_result INT;
            SET @resource=CONCAT(N'cpat-public-submissions-',CONVERT(NVARCHAR(10),@today,23));
            EXEC @lock_result=sys.sp_getapplock
                @Resource=@resource,
                @LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=5000;
            IF @lock_result<0 BEGIN ;THROW 51020, 'The daily demo submission limit has been reached.', 1; END;
            SELECT @submission_count=COUNT_BIG(*)
            FROM dbo.AuditLog
            WHERE changed_at>=@today
              AND table_name IN (N'Visitors',N'Leads')
              AND action=N'INSERT'
              AND details LIKE N'Public demo submission.%';
            IF @submission_count>=1000 BEGIN ;THROW 51020, 'The daily demo submission limit has been reached.', 1; END;
        END;
        INSERT dbo.Leads(content_id,name,email,consent_given,consent_date)
        VALUES(@content_id,@name,@email,1,SYSUTCDATETIME());
        DECLARE @id INT = SCOPE_IDENTITY();
        INSERT dbo.AuditLog(table_name,action,record_id,details)
        VALUES(N'Leads',N'INSERT',CONVERT(NVARCHAR(100),@id),
               CASE WHEN @is_public=1 THEN N'Public demo submission. Lead captured with consent.'
                    ELSE N'Lead captured with consent.' END);
        COMMIT;
        SELECT @id AS id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Publishes content only after every required compliance check exists and passes.
CREATE OR ALTER PROCEDURE dbo.sp_PublishContent @content_id INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.Content WHERE id=@content_id) BEGIN ;THROW 51002, 'Content was not found.', 1; END;
        IF NOT EXISTS (SELECT 1 FROM dbo.ComplianceChecks WHERE content_id=@content_id) BEGIN ;THROW 51003, 'Publication blocked: no compliance checks exist.', 1; END;
        IF EXISTS (SELECT 1 FROM dbo.ComplianceChecks WHERE content_id=@content_id AND passed=0) BEGIN ;THROW 51004, 'Publication blocked: one or more compliance checks failed.', 1; END;
        IF EXISTS (
            SELECT 1 FROM (VALUES
                (N'No guaranteed results'),(N'No patient data in ads'),(N'Consent before contact'),(N'No pay-per-referral'),
                (N'No misleading testimonials'),(N'Doctor-reviewed'),(N'Disclaimer present'),(N'No cold messaging without permission')
            ) AS required([rule])
            WHERE NOT EXISTS (SELECT 1 FROM dbo.ComplianceChecks c WHERE c.content_id=@content_id AND c.[rule]=required.[rule] AND c.passed=1)
        ) BEGIN ;THROW 51009, 'Publication blocked: one or more required compliance checks are missing.', 1; END;
        UPDATE dbo.Content SET status=N'Published', publish_date=CONVERT(date,SYSUTCDATETIME()) WHERE id=@content_id;
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Content',N'PUBLISH',CONVERT(NVARCHAR(100),@content_id),N'Content passed compliance checks.');
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Records a booking only for an existing lead whose explicit consent is stored.
CREATE OR ALTER PROCEDURE dbo.sp_RecordBooking @lead_id INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.Leads WHERE id=@lead_id AND consent_given=1) BEGIN ;THROW 51005, 'Booking requires a lead with recorded consent.', 1; END;
        INSERT dbo.Bookings(lead_id) VALUES(@lead_id);
        DECLARE @id INT = SCOPE_IDENTITY();
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Bookings',N'INSERT',CONVERT(NVARCHAR(100),@id),CONCAT(N'Booking recorded for lead ',@lead_id,N'.'));
        COMMIT;
        SELECT @id AS id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns consented lead records newest first for the admin lead table.
CREATE OR ALTER PROCEDURE dbo.sp_ListLeads
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT id,content_id,name,email,consent_given,consent_date,created_at
        FROM dbo.Leads
        ORDER BY created_at DESC,id DESC;
        COMMIT;
    END TRY
    BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO
-- Returns recorded bookings newest first for the admin booking table.
CREATE OR ALTER PROCEDURE dbo.sp_ListBookings
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT id,lead_id,booking_date
        FROM dbo.Bookings
        ORDER BY booking_date DESC,id DESC;
        COMMIT;
    END TRY
    BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO
-- Records an anonymous content visit with its attribution source.
CREATE OR ALTER PROCEDURE dbo.sp_LogVisit
    @content_id INT,@source NVARCHAR(80),@is_public BIT=1
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @is_public=1
        BEGIN
            DECLARE @today DATE=CONVERT(date,SYSUTCDATETIME()),@submission_count BIGINT,
                    @resource NVARCHAR(255),@lock_result INT;
            SET @resource=CONCAT(N'cpat-public-submissions-',CONVERT(NVARCHAR(10),@today,23));
            EXEC @lock_result=sys.sp_getapplock
                @Resource=@resource,
                @LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=5000;
            IF @lock_result<0 BEGIN ;THROW 51020, 'The daily demo submission limit has been reached.', 1; END;
            SELECT @submission_count=COUNT_BIG(*)
            FROM dbo.AuditLog
            WHERE changed_at>=@today
              AND table_name IN (N'Visitors',N'Leads')
              AND action=N'INSERT'
              AND details LIKE N'Public demo submission.%';
            IF @submission_count>=1000 BEGIN ;THROW 51020, 'The daily demo submission limit has been reached.', 1; END;
        END;
        INSERT dbo.Visitors(content_id,source) VALUES(@content_id,@source);
        DECLARE @id BIGINT = SCOPE_IDENTITY();
        INSERT dbo.AuditLog(table_name,action,record_id,details)
        VALUES(N'Visitors',N'INSERT',CONVERT(NVARCHAR(100),@id),
               CASE WHEN @is_public=1 THEN CONCAT(N'Public demo submission. Source: ',@source)
                    ELSE CONCAT(N'Source: ',@source) END);
        COMMIT;
        SELECT @id AS id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns the content list through a stored-procedure-only API.
CREATE OR ALTER PROCEDURE dbo.sp_ListContent
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT id,title,type,author_doctor,slug,summary,body,category,tags,reading_minutes,
               reviewed_by,last_reviewed,disclaimer_included,status,publish_date,cost_spent
        FROM dbo.Content
        ORDER BY id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns a complete content item for public slug-based reads.
CREATE OR ALTER PROCEDURE dbo.sp_GetContentBySlug @slug NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.Content WHERE slug=@slug AND status=N'Published')
        BEGIN ;THROW 51012,'Published content was not found.',1; END;
        SELECT id,title,type,author_doctor,slug,summary,body,category,tags,reading_minutes,
               reviewed_by,last_reviewed,disclaimer_included,status,publish_date,cost_spent
        FROM dbo.Content
        WHERE slug=@slug AND status=N'Published';
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns only published slugs for sitemap generation.
CREATE OR ALTER PROCEDURE dbo.sp_ListPublishedSlugs
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT slug
        FROM dbo.Content
        WHERE status=N'Published'
        ORDER BY publish_date DESC,slug;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns a content item's compliance checks, rejecting unknown content IDs.
CREATE OR ALTER PROCEDURE dbo.sp_GetContentCompliance @content_id INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.Content WHERE id=@content_id)
        BEGIN ;THROW 51002, 'Content was not found.', 1; END;
        SELECT id,content_id,[rule],passed,checked_at
        FROM dbo.ComplianceChecks
        WHERE content_id=@content_id
        ORDER BY id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Reports missing or failed required checks without changing compliance data.
CREATE OR ALTER PROCEDURE dbo.sp_CheckPublishReadiness @content_id INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.Content WHERE id=@content_id)
        BEGIN ;THROW 51002, 'Content was not found.', 1; END;

        DECLARE @required_rules TABLE([rule] NVARCHAR(200) PRIMARY KEY);
        INSERT @required_rules([rule]) VALUES
            (N'No guaranteed results'),
            (N'No patient data in ads'),
            (N'Consent before contact'),
            (N'No pay-per-referral'),
            (N'No misleading testimonials'),
            (N'Doctor-reviewed'),
            (N'Disclaimer present'),
            (N'No cold messaging without permission');

        SELECT required.[rule],
               CASE WHEN checks.content_id IS NULL THEN N'Missing' ELSE N'Failed' END AS status
        FROM @required_rules required
        LEFT JOIN dbo.ComplianceChecks checks
          ON checks.content_id=@content_id AND checks.[rule]=required.[rule]
        WHERE checks.content_id IS NULL OR checks.passed=0
        ORDER BY required.[rule];
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns the aggregated funnel without exposing a direct view query to callers.
CREATE OR ALTER PROCEDURE dbo.sp_GetContentFunnel
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT content_id,title,type,status,cost_spent,visits,signups,bookings,cost_per_booking
        FROM dbo.vw_ContentFunnel
        ORDER BY content_id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns the latest audit entries with a bounded row count.
CREATE OR ALTER PROCEDURE dbo.sp_GetAuditLog @limit INT=500
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @limit<1 OR @limit>500
        BEGIN ;THROW 51010, 'Audit row limit must be between 1 and 500.', 1; END;
        SELECT TOP (@limit) id,table_name,action,record_id,changed_at,details
        FROM dbo.AuditLog
        ORDER BY changed_at DESC,id DESC;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns dashboard totals for the requested inclusive calendar-day window.
CREATE OR ALTER PROCEDURE dbo.sp_GetDashboardKpis @days INT=90
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @days<1 OR @days>3650 BEGIN ;THROW 51011,'Days must be between 1 and 3650.',1; END;
        DECLARE @start_date DATE=DATEADD(day,1-@days,CONVERT(date,SYSUTCDATETIME()));
        SELECT
            (SELECT COUNT_BIG(*) FROM dbo.Visitors WHERE visit_date>=@start_date) AS visits,
            (SELECT COUNT_BIG(*) FROM dbo.Leads WHERE created_at>=@start_date) AS leads,
            (SELECT COUNT_BIG(*) FROM dbo.Bookings WHERE booking_date>=@start_date) AS bookings,
            (SELECT COUNT(*) FROM dbo.Content WHERE status=N'Published') AS published_items,
            (SELECT AVG(CAST(passed AS DECIMAL(5,2))*100) FROM dbo.ComplianceChecks) AS average_compliance_score,
            (SELECT COUNT(*) FROM dbo.Content c WHERE c.status=N'Published' AND EXISTS (
                SELECT 1 FROM dbo.ComplianceChecks cc WHERE cc.content_id=c.id AND cc.passed=0
            )) AS published_items_with_failing_checks;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns one row per calendar day, including days with no activity.
CREATE OR ALTER PROCEDURE dbo.sp_GetTimeSeries @days INT=90
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @days<1 OR @days>3650 BEGIN ;THROW 51011,'Days must be between 1 and 3650.',1; END;
        DECLARE @today DATE=CONVERT(date,SYSUTCDATETIME());
        ;WITH Calendar AS (
            SELECT 0 AS day_offset
            UNION ALL
            SELECT day_offset+1 FROM Calendar WHERE day_offset+1<@days
        )
        SELECT d.activity_date,
               COALESCE(v.visits,0) AS visits,
               COALESCE(l.leads,0) AS leads,
               COALESCE(b.bookings,0) AS bookings
        FROM (
            SELECT DATEADD(day,-day_offset,@today) AS activity_date FROM Calendar
        ) d
        LEFT JOIN (
            SELECT CONVERT(date,visit_date) AS activity_date,COUNT_BIG(*) AS visits
            FROM dbo.Visitors
            WHERE visit_date>=DATEADD(day,1-@days,@today)
            GROUP BY CONVERT(date,visit_date)
        ) v ON v.activity_date=d.activity_date
        LEFT JOIN (
            SELECT CONVERT(date,created_at) AS activity_date,COUNT_BIG(*) AS leads
            FROM dbo.Leads
            WHERE created_at>=DATEADD(day,1-@days,@today)
            GROUP BY CONVERT(date,created_at)
        ) l ON l.activity_date=d.activity_date
        LEFT JOIN (
            SELECT CONVERT(date,booking_date) AS activity_date,COUNT_BIG(*) AS bookings
            FROM dbo.Bookings
            WHERE booking_date>=DATEADD(day,1-@days,@today)
            GROUP BY CONVERT(date,booking_date)
        ) b ON b.activity_date=d.activity_date
        ORDER BY d.activity_date
        OPTION (MAXRECURSION 0);
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns funnel totals grouped by content type for the requested window.
CREATE OR ALTER PROCEDURE dbo.sp_GetChannelPerformance @days INT=90
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @days<1 OR @days>3650 BEGIN ;THROW 51011,'Days must be between 1 and 3650.',1; END;
        DECLARE @start_date DATE=DATEADD(day,1-@days,CONVERT(date,SYSUTCDATETIME()));
        SELECT c.type,
               SUM(COALESCE(v.visits,0)) AS visits,
               SUM(COALESCE(l.leads,0)) AS leads,
               SUM(COALESCE(b.bookings,0)) AS bookings,
               CAST(100.0*SUM(COALESCE(l.leads,0))/NULLIF(SUM(COALESCE(v.visits,0)),0) AS DECIMAL(7,2)) AS lead_rate_percent,
               CAST(100.0*SUM(COALESCE(b.bookings,0))/NULLIF(SUM(COALESCE(l.leads,0)),0) AS DECIMAL(7,2)) AS booking_rate_percent
        FROM dbo.Content c
        LEFT JOIN (
            SELECT content_id,COUNT_BIG(*) AS visits
            FROM dbo.Visitors WHERE visit_date>=@start_date GROUP BY content_id
        ) v ON v.content_id=c.id
        LEFT JOIN (
            SELECT content_id,COUNT_BIG(*) AS leads
            FROM dbo.Leads WHERE created_at>=@start_date GROUP BY content_id
        ) l ON l.content_id=c.id
        LEFT JOIN (
            SELECT l.content_id,COUNT_BIG(*) AS bookings
            FROM dbo.Bookings b JOIN dbo.Leads l ON l.id=b.lead_id
            WHERE b.booking_date>=@start_date GROUP BY l.content_id
        ) b ON b.content_id=c.id
        GROUP BY c.type
        ORDER BY c.type;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns one scorecard row per content item with compliance and activity totals.
CREATE OR ALTER PROCEDURE dbo.sp_GetContentScorecard @days INT=90
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @days<1 OR @days>3650 BEGIN ;THROW 51011,'Days must be between 1 and 3650.',1; END;
        DECLARE @start_date DATE=DATEADD(day,1-@days,CONVERT(date,SYSUTCDATETIME()));
        SELECT c.id AS content_id,c.title,c.type,c.status,c.slug,
               (SELECT COUNT_BIG(*) FROM dbo.Visitors v WHERE v.content_id=c.id AND v.visit_date>=@start_date) AS visits,
               (SELECT COUNT_BIG(*) FROM dbo.Leads l WHERE l.content_id=c.id AND l.created_at>=@start_date) AS leads,
               (SELECT COUNT_BIG(*) FROM dbo.Bookings b JOIN dbo.Leads l ON l.id=b.lead_id
                WHERE l.content_id=c.id AND b.booking_date>=@start_date) AS bookings,
               (SELECT COUNT(*) FROM dbo.ComplianceChecks cc WHERE cc.content_id=c.id) AS compliance_checks,
               (SELECT COUNT(*) FROM dbo.ComplianceChecks cc WHERE cc.content_id=c.id AND cc.passed=0) AS failed_checks,
               CAST(100.0*(SELECT COUNT(*) FROM dbo.ComplianceChecks cc WHERE cc.content_id=c.id AND cc.passed=1)
                    /NULLIF((SELECT COUNT(*) FROM dbo.ComplianceChecks cc WHERE cc.content_id=c.id),0)
                    AS DECIMAL(7,2)) AS compliance_score
        FROM dbo.Content c
        ORDER BY c.id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns a content-by-[rule] matrix and the overall pass rate for each [rule].
CREATE OR ALTER PROCEDURE dbo.sp_GetRuleMatrix @days INT=90
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @days<1 OR @days>3650 BEGIN ;THROW 51011,'Days must be between 1 and 3650.',1; END;
        DECLARE @start_date DATE=DATEADD(day,1-@days,CONVERT(date,SYSUTCDATETIME()));
        ;WITH CurrentChecks AS (
            SELECT content_id,[rule],passed
            FROM dbo.ComplianceChecks
            WHERE checked_at>=@start_date
        ),
        RuleRates AS (
            SELECT [rule],CAST(100.0*SUM(CASE WHEN passed=1 THEN 1 ELSE 0 END)
                /NULLIF(COUNT(*),0) AS DECIMAL(7,2)) AS pass_rate_percent
            FROM CurrentChecks
            GROUP BY [rule]
        )
        SELECT c.id AS content_id,c.title,r.[rule],cc.passed,rr.pass_rate_percent
        FROM dbo.Content c
        CROSS JOIN (SELECT DISTINCT [rule] FROM dbo.ComplianceChecks WHERE checked_at>=@start_date) r
        LEFT JOIN CurrentChecks cc ON cc.content_id=c.id AND cc.[rule]=r.[rule]
        LEFT JOIN RuleRates rr ON rr.[rule]=r.[rule]
        ORDER BY c.id,r.[rule];
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
-- Returns action counts per day followed by the latest 20 audit events in the window.
CREATE OR ALTER PROCEDURE dbo.sp_GetAuditSummary @days INT=90
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @days<1 OR @days>3650 BEGIN ;THROW 51011,'Days must be between 1 and 3650.',1; END;
        DECLARE @start_date DATE=DATEADD(day,1-@days,CONVERT(date,SYSUTCDATETIME()));
        DECLARE @summary_rows INT,@event_rows INT;
        SELECT @summary_rows=COUNT(*) FROM (
            SELECT CONVERT(date,changed_at) AS audit_date,action
            FROM dbo.AuditLog WHERE changed_at>=@start_date
            GROUP BY CONVERT(date,changed_at),action
        ) summaries;
        SELECT @event_rows=CASE WHEN COUNT_BIG(*)>20 THEN 20 ELSE COUNT_BIG(*) END
        FROM dbo.AuditLog WHERE changed_at>=@start_date;
        PRINT CONCAT(N'sp_GetAuditSummary action/day rows: ',@summary_rows);
        PRINT CONCAT(N'sp_GetAuditSummary latest event rows: ',@event_rows);

        SELECT CONVERT(date,changed_at) AS audit_date,action,COUNT_BIG(*) AS event_count
        FROM dbo.AuditLog
        WHERE changed_at>=@start_date
        GROUP BY CONVERT(date,changed_at),action
        ORDER BY audit_date,action;

        SELECT TOP (20) id,table_name,action,record_id,changed_at,details
        FROM dbo.AuditLog
        WHERE changed_at>=@start_date
        ORDER BY changed_at DESC,id DESC;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH
END;
GO
