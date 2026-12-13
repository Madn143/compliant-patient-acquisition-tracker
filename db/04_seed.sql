USE PatientAcquisition;
GO
SET NOCOUNT ON;
DECLARE @rules TABLE([rule] NVARCHAR(200) PRIMARY KEY);
INSERT @rules VALUES
(N'No guaranteed results'),(N'No patient data in ads'),(N'Consent before contact'),(N'No pay-per-referral'),
(N'No misleading testimonials'),(N'Doctor-reviewed'),(N'Disclaimer present'),(N'No cold messaging without permission');

IF NOT EXISTS (SELECT 1 FROM dbo.Content)
BEGIN
    INSERT dbo.Content(title,type,author_doctor,status,publish_date,cost_spent) VALUES
    (N'Understanding Preventive Care',N'Article',N'Dr. Demo A',N'Published','2026-01-10',120.00),
    (N'Heart Health Q&A',N'Webinar',N'Dr. Demo B',N'Published','2026-01-12',250.00),
    (N'Sleep and Wellness Tips',N'Post',N'Dr. Demo C',N'Published','2026-01-14',45.00),
    (N'Nutrition Basics',N'Article',N'Dr. Demo A',N'Published','2026-01-16',80.00),
    (N'Movement for Every Day',N'Post',N'Dr. Demo D',N'Published','2026-01-18',30.00),
    (N'Managing Stress Webinar',N'Webinar',N'Dr. Demo B',N'Published','2026-01-20',190.00),
    (N'Questions for Your Doctor',N'Article',N'Dr. Demo C',N'Published','2026-01-22',60.00),
    (N'Healthy Habits Carousel',N'Post',N'Dr. Demo D',N'Published','2026-01-24',25.00),
    (N'Care Options Overview',N'Article',N'Dr. Demo A',N'Draft',NULL,100.00),
    (N'Community Health Session',N'Webinar',N'Dr. Demo B',N'Draft',NULL,220.00);
    INSERT dbo.ComplianceChecks(content_id,[rule],passed)
    SELECT c.id,r.[rule],CASE WHEN c.id=9 AND r.[rule]=N'Doctor-reviewed' THEN 0 ELSE 1 END
    FROM dbo.Content c CROSS JOIN @rules r;
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Leads)
BEGIN
    DECLARE @i INT=1, @content INT;
    WHILE @i<=50
    BEGIN
        SET @content=((@i-1)%10)+1;
        INSERT dbo.Leads(content_id,name,email,consent_given,consent_date)
        VALUES(@content,CONCAT(N'Demo Person ',@i),CONCAT(N'demo',@i,N'@example.test'),1,DATEADD(day,-@i,SYSUTCDATETIME()));
        SET @i+=1;
    END;
    INSERT dbo.Bookings(lead_id,booking_date)
    SELECT id,DATEADD(day,1,created_at) FROM dbo.Leads WHERE id%3<>0;
    SET @i=1;
    WHILE @i<=120
    BEGIN
        SET @content=((@i-1)%10)+1;
        INSERT dbo.Visitors(content_id,source,visit_date)
        VALUES(@content,CASE @i%3 WHEN 0 THEN N'webinar' WHEN 1 THEN N'doctor article' ELSE N'social post' END,DATEADD(day,-@i,SYSUTCDATETIME()));
        SET @i+=1;
    END;
END;
GO
