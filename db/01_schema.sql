IF DB_ID(N'PatientAcquisition') IS NULL EXEC(N'CREATE DATABASE PatientAcquisition');
GO
USE PatientAcquisition;
GO

CREATE TABLE dbo.Content (
    id INT IDENTITY(1,1) PRIMARY KEY,
    title NVARCHAR(200) NOT NULL,
    type NVARCHAR(20) NOT NULL CHECK (type IN (N'Article', N'Webinar', N'Post')),
    author_doctor NVARCHAR(160) NOT NULL,
    slug NVARCHAR(200) NOT NULL CONSTRAINT DF_Content_slug DEFAULT (LOWER(CONVERT(NVARCHAR(36),NEWID()))),
    summary NVARCHAR(500) NOT NULL CONSTRAINT DF_Content_summary DEFAULT N'',
    body NVARCHAR(MAX) NOT NULL CONSTRAINT DF_Content_body DEFAULT N'',
    category NVARCHAR(80) NOT NULL CONSTRAINT DF_Content_category DEFAULT N'General Health',
    tags NVARCHAR(500) NOT NULL CONSTRAINT DF_Content_tags DEFAULT N'',
    reading_minutes SMALLINT NOT NULL CONSTRAINT DF_Content_reading_minutes DEFAULT 1 CHECK (reading_minutes > 0),
    reviewed_by NVARCHAR(160) NOT NULL CONSTRAINT DF_Content_reviewed_by DEFAULT N'Dr. A. Demo',
    last_reviewed DATE NULL,
    disclaimer_included BIT NOT NULL CONSTRAINT DF_Content_disclaimer DEFAULT 0,
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_Content_status DEFAULT N'Draft' CHECK (status IN (N'Draft', N'Published')),
    publish_date DATE NULL,
    cost_spent DECIMAL(12,2) NOT NULL CONSTRAINT DF_Content_cost DEFAULT 0 CHECK (cost_spent >= 0),
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_Content_created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Content_slug UNIQUE(slug),
    CONSTRAINT CK_Content_slug_url_safe CHECK (
        slug <> N''
        AND slug COLLATE Latin1_General_100_BIN2 = LOWER(slug) COLLATE Latin1_General_100_BIN2
        AND slug COLLATE Latin1_General_100_BIN2 NOT LIKE N'%[^a-z0-9-]%'
        AND LEFT(slug,1) <> N'-'
        AND RIGHT(slug,1) <> N'-'
    )
);

CREATE TABLE dbo.Visitors (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    content_id INT NOT NULL REFERENCES dbo.Content(id),
    source NVARCHAR(80) NOT NULL,
    visit_date DATETIME2(0) NOT NULL CONSTRAINT DF_Visitors_date DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_Visitors_content_id ON dbo.Visitors(content_id);

CREATE TABLE dbo.Leads (
    id INT IDENTITY(1,1) PRIMARY KEY,
    content_id INT NOT NULL REFERENCES dbo.Content(id),
    name NVARCHAR(120) NOT NULL,
    email NVARCHAR(254) NOT NULL,
    consent_given BIT NOT NULL CONSTRAINT CK_Leads_consent CHECK (consent_given = 1),
    consent_date DATETIME2(0) NOT NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_Leads_created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Leads_content_email UNIQUE(content_id, email)
);
CREATE INDEX IX_Leads_content_id ON dbo.Leads(content_id);

CREATE TABLE dbo.Bookings (
    id INT IDENTITY(1,1) PRIMARY KEY,
    lead_id INT NOT NULL REFERENCES dbo.Leads(id),
    booking_date DATETIME2(0) NOT NULL CONSTRAINT DF_Bookings_date DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_Bookings_lead_id ON dbo.Bookings(lead_id);

CREATE TABLE dbo.ComplianceChecks (
    id INT IDENTITY(1,1) PRIMARY KEY,
    content_id INT NOT NULL REFERENCES dbo.Content(id),
    [rule] NVARCHAR(200) NOT NULL,
    passed BIT NOT NULL,
    checked_at DATETIME2(0) NOT NULL CONSTRAINT DF_ComplianceChecks_date DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_ComplianceChecks_content_rule UNIQUE(content_id, [rule])
);

CREATE TABLE dbo.AuditLog (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    table_name SYSNAME NOT NULL,
    action NVARCHAR(40) NOT NULL,
    record_id NVARCHAR(100) NOT NULL,
    changed_at DATETIME2(0) NOT NULL CONSTRAINT DF_AuditLog_date DEFAULT SYSUTCDATETIME(),
    details NVARCHAR(MAX) NULL
);
GO
