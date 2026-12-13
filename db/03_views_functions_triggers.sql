USE PatientAcquisition;
GO
CREATE OR ALTER VIEW dbo.vw_ContentFunnel AS
SELECT c.id AS content_id, c.title, c.type, c.status, c.cost_spent,
       COALESCE(v.visits,0) AS visits, COALESCE(l.signups,0) AS signups,
       COALESCE(b.bookings,0) AS bookings,
       CAST(c.cost_spent / NULLIF(b.bookings,0) AS DECIMAL(12,2)) AS cost_per_booking
FROM dbo.Content c
LEFT JOIN (SELECT content_id,COUNT_BIG(*) visits FROM dbo.Visitors GROUP BY content_id) v ON v.content_id=c.id
LEFT JOIN (SELECT content_id,COUNT_BIG(*) signups FROM dbo.Leads GROUP BY content_id) l ON l.content_id=c.id
LEFT JOIN (SELECT l.content_id,COUNT_BIG(*) bookings FROM dbo.Bookings b JOIN dbo.Leads l ON l.id=b.lead_id GROUP BY l.content_id) b ON b.content_id=c.id;
GO
CREATE OR ALTER FUNCTION dbo.fn_CostPerBooking(@content_id INT)
RETURNS DECIMAL(12,2)
AS
BEGIN
    DECLARE @result DECIMAL(12,2);
    SELECT @result=CAST(c.cost_spent / NULLIF(COUNT(b.id),0) AS DECIMAL(12,2))
    FROM dbo.Content c LEFT JOIN dbo.Leads l ON l.content_id=c.id LEFT JOIN dbo.Bookings b ON b.lead_id=l.id
    WHERE c.id=@content_id GROUP BY c.cost_spent;
    RETURN @result;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_Leads_AuditConsentUpdate ON dbo.Leads
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF UPDATE(consent_given) OR UPDATE(consent_date)
    BEGIN
        INSERT dbo.AuditLog(table_name,action,record_id,details)
        SELECT N'Leads',N'UPDATE consent',CONVERT(NVARCHAR(100),i.id),
               CONCAT(N'consent_given: ',d.consent_given,N' -> ',i.consent_given,
                      N'; consent_date: ',CONVERT(NVARCHAR(33),d.consent_date,126),
                      N' -> ',CONVERT(NVARCHAR(33),i.consent_date,126))
        FROM inserted i JOIN deleted d ON d.id=i.id
        WHERE d.consent_given <> i.consent_given
           OR d.consent_date <> i.consent_date;
    END;
END;
GO
