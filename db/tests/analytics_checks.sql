USE PatientAcquisition;
GO
SET NOCOUNT ON;

DECLARE @days INT=90;
DECLARE @start_date DATE=DATEADD(day,1-@days,CONVERT(date,SYSUTCDATETIME()));
DECLARE @expected_visits BIGINT=(SELECT COUNT_BIG(*) FROM dbo.Visitors WHERE visit_date>=@start_date);
DECLARE @expected_leads BIGINT=(SELECT COUNT_BIG(*) FROM dbo.Leads WHERE created_at>=@start_date);
DECLARE @expected_bookings BIGINT=(SELECT COUNT_BIG(*) FROM dbo.Bookings WHERE booking_date>=@start_date);
DECLARE @row_count INT;

DECLARE @kpis TABLE (
    visits BIGINT,leads BIGINT,bookings BIGINT,published_items INT,
    average_compliance_score DECIMAL(12,2),published_items_with_failing_checks INT
);
INSERT @kpis EXEC dbo.sp_GetDashboardKpis @days;
IF EXISTS (SELECT 1 FROM @kpis WHERE visits<>@expected_visits OR leads<>@expected_leads OR bookings<>@expected_bookings)
    BEGIN ;THROW 51101,'Dashboard KPI totals do not match the raw activity tables.',1; END;
SELECT @row_count=COUNT(*) FROM @kpis;
PRINT CONCAT(N'sp_GetDashboardKpis rows: ',@row_count);

DECLARE @series TABLE (
    activity_date DATE,visits BIGINT,leads BIGINT,bookings BIGINT
);
INSERT @series EXEC dbo.sp_GetTimeSeries @days;
IF (SELECT COUNT(*) FROM @series)<>@days
   OR (SELECT COALESCE(SUM(visits),0) FROM @series)<>@expected_visits
   OR (SELECT COALESCE(SUM(leads),0) FROM @series)<>@expected_leads
   OR (SELECT COALESCE(SUM(bookings),0) FROM @series)<>@expected_bookings
    BEGIN ;THROW 51102,'Time-series totals do not match the raw activity tables.',1; END;
SELECT @row_count=COUNT(*) FROM @series;
PRINT CONCAT(N'sp_GetTimeSeries rows: ',@row_count);

DECLARE @channels TABLE (
    type NVARCHAR(20),visits BIGINT,leads BIGINT,bookings BIGINT,
    lead_rate_percent DECIMAL(7,2),booking_rate_percent DECIMAL(7,2)
);
INSERT @channels EXEC dbo.sp_GetChannelPerformance @days;
IF (SELECT COALESCE(SUM(visits),0) FROM @channels)<>@expected_visits
   OR (SELECT COALESCE(SUM(leads),0) FROM @channels)<>@expected_leads
   OR (SELECT COALESCE(SUM(bookings),0) FROM @channels)<>@expected_bookings
    BEGIN ;THROW 51103,'Channel totals do not match the raw activity tables.',1; END;
IF (SELECT lead_rate_percent FROM @channels WHERE type=N'Webinar')
       <=(SELECT lead_rate_percent FROM @channels WHERE type=N'Post')
   OR (SELECT booking_rate_percent FROM @channels WHERE type=N'Webinar')
       <=(SELECT booking_rate_percent FROM @channels WHERE type=N'Post')
    BEGIN ;THROW 51111,'Seed webinars must convert better than posts.',1; END;
SELECT @row_count=COUNT(*) FROM @channels;
PRINT CONCAT(N'sp_GetChannelPerformance rows: ',@row_count);

DECLARE @scorecard TABLE (
    content_id INT,title NVARCHAR(200),type NVARCHAR(20),status NVARCHAR(20),slug NVARCHAR(200),
    visits BIGINT,leads BIGINT,bookings BIGINT,compliance_checks INT,failed_checks INT,
    compliance_score DECIMAL(7,2)
);
INSERT @scorecard EXEC dbo.sp_GetContentScorecard @days;
IF (SELECT COUNT(*) FROM @scorecard)<>(SELECT COUNT(*) FROM dbo.Content)
   OR (SELECT COALESCE(SUM(visits),0) FROM @scorecard)<>@expected_visits
   OR (SELECT COALESCE(SUM(leads),0) FROM @scorecard)<>@expected_leads
   OR (SELECT COALESCE(SUM(bookings),0) FROM @scorecard)<>@expected_bookings
    BEGIN ;THROW 51104,'Content scorecard totals do not match the raw tables.',1; END;
SELECT @row_count=COUNT(*) FROM @scorecard;
PRINT CONCAT(N'sp_GetContentScorecard rows: ',@row_count);

DECLARE @matrix TABLE (
    content_id INT,title NVARCHAR(200),[rule] NVARCHAR(200),passed BIT,pass_rate_percent DECIMAL(7,2)
);
INSERT @matrix EXEC dbo.sp_GetRuleMatrix @days;
IF (SELECT COUNT(*) FROM @matrix)<>
   (SELECT (SELECT COUNT(*) FROM dbo.Content)*
           (SELECT COUNT(DISTINCT [rule]) FROM dbo.ComplianceChecks WHERE checked_at>=@start_date))
    BEGIN ;THROW 51105,'Rule matrix row count does not match content and compliance rules.',1; END;
SELECT @row_count=COUNT(*) FROM @matrix;
PRINT CONCAT(N'sp_GetRuleMatrix rows: ',@row_count);

DECLARE @content TABLE (
    id INT,title NVARCHAR(200),type NVARCHAR(20),author_doctor NVARCHAR(160),slug NVARCHAR(200),
    summary NVARCHAR(500),body NVARCHAR(MAX),category NVARCHAR(80),tags NVARCHAR(500),
    reading_minutes SMALLINT,reviewed_by NVARCHAR(160),last_reviewed DATE,disclaimer_included BIT,
    status NVARCHAR(20),publish_date DATE,cost_spent DECIMAL(12,2)
);
INSERT @content EXEC dbo.sp_ListContent;
IF (SELECT COUNT(*) FROM @content)<>(SELECT COUNT(*) FROM dbo.Content)
    BEGIN ;THROW 51106,'Content list procedure did not return every content item.',1; END;
SELECT @row_count=COUNT(*) FROM @content;
PRINT CONCAT(N'sp_ListContent rows: ',@row_count);

DECLARE @content_detail TABLE (
    id INT,title NVARCHAR(200),type NVARCHAR(20),author_doctor NVARCHAR(160),slug NVARCHAR(200),
    summary NVARCHAR(500),body NVARCHAR(MAX),category NVARCHAR(80),tags NVARCHAR(500),
    reading_minutes SMALLINT,reviewed_by NVARCHAR(160),last_reviewed DATE,disclaimer_included BIT,
    status NVARCHAR(20),publish_date DATE,cost_spent DECIMAL(12,2)
);
INSERT @content_detail EXEC dbo.sp_GetContentBySlug @slug=N'seasonal-flu-prevention';
IF (SELECT COUNT(*) FROM @content_detail)<>1
   OR NOT EXISTS (SELECT 1 FROM @content_detail WHERE body LIKE N'%Demo content for a software prototype. This is not medical advice.')
    BEGIN ;THROW 51107,'Slug detail procedure did not return the expected full content item.',1; END;
SELECT @row_count=COUNT(*) FROM @content_detail;
PRINT CONCAT(N'sp_GetContentBySlug rows: ',@row_count);

DECLARE @slugs TABLE (slug NVARCHAR(200));
INSERT @slugs EXEC dbo.sp_ListPublishedSlugs;
IF (SELECT COUNT(*) FROM @slugs)<>(SELECT COUNT(*) FROM dbo.Content WHERE status=N'Published')
    BEGIN ;THROW 51108,'Published slug list does not match published content.',1; END;
SELECT @row_count=COUNT(*) FROM @slugs;
PRINT CONCAT(N'sp_ListPublishedSlugs rows: ',@row_count);

EXEC dbo.sp_GetAuditSummary @days;
IF NOT EXISTS (SELECT 1 FROM dbo.AuditLog WHERE changed_at>=@start_date)
    BEGIN ;THROW 51109,'Audit summary has no events in the requested period.',1; END;

IF (SELECT COUNT(*) FROM dbo.Content)<>14
   OR (SELECT COUNT(*) FROM dbo.Content WHERE status=N'Draft')<>3
   OR (SELECT COUNT(*) FROM dbo.Content WHERE status=N'Published')<>11
   OR NOT EXISTS (
       SELECT 1 FROM dbo.Content c JOIN dbo.ComplianceChecks cc ON cc.content_id=c.id
       WHERE c.id=9 AND c.slug=N'first-telehealth-visit' AND c.status=N'Draft'
         AND cc.[rule]=N'Doctor-reviewed' AND cc.passed=0
   )
   OR NOT EXISTS (SELECT 1 FROM dbo.Content WHERE id=10 AND slug=N'back-pain-movement-and-posture' AND status=N'Draft')
   OR NOT EXISTS (SELECT 1 FROM dbo.Content WHERE id=14 AND slug=N'post-telehealth-vs-urgent-care' AND status=N'Draft')
   OR (SELECT COUNT(*) FROM dbo.ComplianceChecks WHERE [rule]=N'Doctor-reviewed' AND passed=0)<>1
    BEGIN ;THROW 51110,'Seed content or failed-check expectations are not met.',1; END;

DECLARE @word_counts TABLE (content_id INT,content_type NVARCHAR(20),word_count INT);
INSERT @word_counts(content_id,content_type,word_count)
SELECT c.id,c.type,COUNT(*)
FROM dbo.Content c
CROSS APPLY STRING_SPLIT(REPLACE(REPLACE(c.body,CHAR(10),N' '),CHAR(13),N' '),N' ') words
WHERE words.value<>N''
GROUP BY c.id,c.type;
IF EXISTS (SELECT 1 FROM @word_counts
    WHERE (content_type=N'Article' AND (word_count<250 OR word_count>400))
       OR (content_type IN (N'Webinar',N'Post') AND (word_count<80 OR word_count>150)))
   OR EXISTS (SELECT 1 FROM dbo.Content WHERE RIGHT(RTRIM(body),LEN(N'Demo content for a software prototype. This is not medical advice.'))
        <>N'Demo content for a software prototype. This is not medical advice.')
   OR EXISTS (SELECT 1 FROM dbo.Leads WHERE email NOT LIKE N'%@example.com')
    BEGIN ;THROW 51112,'Seed content length, disclaimer, or demo email checks failed.',1; END;
SELECT @row_count=COUNT(*) FROM @word_counts;
PRINT CONCAT(N'Content word-count rows: ',@row_count);

PRINT N'All analytics and content read checks passed.';
GO
