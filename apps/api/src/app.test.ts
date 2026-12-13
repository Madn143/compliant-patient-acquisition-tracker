import request from 'supertest';
import { app } from './app';
import { executeProcedure } from './db';

jest.mock('./db', () => ({
  ...jest.requireActual('./db'),
  executeProcedure: jest.fn(),
}));

const mockedExecuteProcedure = jest.mocked(executeProcedure);

describe('database-enforced consent and publication rules', () => {
  beforeEach(() => {
    mockedExecuteProcedure.mockReset();
  });

  test('rejects lead capture when SQL Server reports missing consent', async () => {
    mockedExecuteProcedure.mockRejectedValue(
      Object.assign(new Error('Consent is required to capture a lead.'), { number: 51001 }),
    );

    const response = await request(app).post('/leads').send({
      content_id: 1,
      name: 'Demo User',
      email: 'no-consent@example.test',
      consent_given: false,
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Consent is required to capture a lead.');
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_CaptureLead', expect.any(Function));
  });

  test('blocks publication when SQL Server reports a failed compliance check', async () => {
    mockedExecuteProcedure.mockRejectedValue(
      Object.assign(new Error('Publication blocked: one or more compliance checks failed.'), {
        number: 51004,
      }),
    );

    const response = await request(app).post('/content/9/publish');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/compliance checks failed/i);
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_PublishContent',
      expect.any(Function),
    );
  });
});
