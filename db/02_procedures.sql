USE PatientAcquisition;
GO
-- Creates a draft content item without allowing callers to set its publication state.
CREATE OR ALTER PROCEDURE dbo.sp_CreateContent
    @title NVARCHAR(200), @type NVARCHAR(20), @author_doctor NVARCHAR(160), @cost_spent DECIMAL(12,2)=0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT dbo.Content(title,type,author_doctor,cost_spent) VALUES(@title,@type,@author_doctor,@cost_spent);
        DECLARE @id INT=SCOPE_IDENTITY();
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Content',N'INSERT',CONVERT(NVARCHAR(100),@id),N'Draft created.');
        COMMIT; SELECT @id AS id;
    END TRY
    BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO
-- Updates draft metadata while preserving the database-managed publication state.
CREATE OR ALTER PROCEDURE dbo.sp_UpdateContent @id INT,@title NVARCHAR(200),@type NVARCHAR(20),@author_doctor NVARCHAR(160),@cost_spent DECIMAL(12,2)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS(SELECT 1 FROM dbo.Content WHERE id=@id) BEGIN ;THROW 51007,'Content was not found.',1; END;
        IF EXISTS(SELECT 1 FROM dbo.Content WHERE id=@id AND status=N'Published') BEGIN ;THROW 51008,'Published content cannot be edited in this prototype.',1; END;
        UPDATE dbo.Content SET title=@title,type=@type,author_doctor=@author_doctor,cost_spent=@cost_spent WHERE id=@id;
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
    @content_id INT, @name NVARCHAR(120), @email NVARCHAR(254), @consent_given BIT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @consent_given <> 1 OR @consent_given IS NULL BEGIN ;THROW 51001, 'Consent is required to capture a lead.', 1; END;
        INSERT dbo.Leads(content_id,name,email,consent_given,consent_date)
        VALUES(@content_id,@name,@email,1,SYSUTCDATETIME());
        DECLARE @id INT = SCOPE_IDENTITY();
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Leads',N'INSERT',CONVERT(NVARCHAR(100),@id),N'Lead captured with consent.');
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
-- Records an anonymous content visit with its attribution source.
CREATE OR ALTER PROCEDURE dbo.sp_LogVisit @content_id INT, @source NVARCHAR(80)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT dbo.Visitors(content_id,source) VALUES(@content_id,@source);
        DECLARE @id BIGINT = SCOPE_IDENTITY();
        INSERT dbo.AuditLog(table_name,action,record_id,details) VALUES(N'Visitors',N'INSERT',CONVERT(NVARCHAR(100),@id),CONCAT(N'Source: ',@source));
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
        SELECT id,title,type,author_doctor,status,publish_date,cost_spent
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
