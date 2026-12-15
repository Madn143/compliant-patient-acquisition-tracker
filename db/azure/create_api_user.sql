IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'cpat_api')
    CREATE USER cpat_api WITH PASSWORD = '<generate-a-long-unique-password>';

-- Rotate the password with: ALTER USER cpat_api WITH PASSWORD = '<new-long-unique-password>';
GRANT EXECUTE ON SCHEMA::dbo TO cpat_api;
