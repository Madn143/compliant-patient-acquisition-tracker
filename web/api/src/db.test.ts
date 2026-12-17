import type { ConnectionPool } from 'mssql';
import { connectWithRetry, isTransientConnectError } from './db';

describe('SQL Server connection retry', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('succeeds on the third attempt with the configured backoff sequence', async () => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const mockedPool = {
      connect: jest.fn<Promise<ConnectionPool>, []>()
        .mockRejectedValueOnce(Object.assign(new Error('Database is not currently available'), { number: 40613 }))
        .mockRejectedValueOnce(Object.assign(new Error('resuming'), { number: 40197 }))
        .mockResolvedValueOnce({} as ConnectionPool),
    };
    const result = connectWithRetry(mockedPool);
    await jest.advanceTimersByTimeAsync(6000);
    await expect(result).resolves.toEqual({});
    expect(mockedPool.connect).toHaveBeenCalledTimes(3);
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  test('does not retry non-transient failures or invalid credentials', async () => {
    const mockedPool = {
      connect: jest.fn<Promise<ConnectionPool>, []>()
        .mockRejectedValueOnce(Object.assign(new Error('login failed'), { code: 'ELOGIN' })),
    };
    await expect(connectWithRetry(mockedPool)).rejects.toThrow('login failed');
    expect(mockedPool.connect).toHaveBeenCalledTimes(1);

    expect(isTransientConnectError(Object.assign(new Error('not currently available'), { number: 18456 }))).toBe(false);
    const badCredentialsPool = {
      connect: jest.fn<Promise<ConnectionPool>, []>().mockRejectedValueOnce(
        Object.assign(new Error('Login failed.'), { number: 18456 }),
      ),
    };
    await expect(connectWithRetry(badCredentialsPool)).rejects.toThrow('Login failed.');
    expect(badCredentialsPool.connect).toHaveBeenCalledTimes(1);
  });

  test('recognizes SQL numbers on wrapped original errors and the waking message', () => {
    expect(isTransientConnectError({ name: 'ConnectionError', originalError: { number: 40501 } })).toBe(true);
    expect(isTransientConnectError({ name: 'ConnectionError', originalError: { isTransient: true } })).toBe(true);
    expect(isTransientConnectError({ message: 'Database is NOT CURRENTLY AVAILABLE right now' })).toBe(true);
    expect(isTransientConnectError({ name: 'RequestError', code: 'ETIMEOUT' })).toBe(false);
  });

  test('stops retrying when the retry budget is exhausted', async () => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const mockedPool = {
      connect: jest.fn<Promise<ConnectionPool>, []>()
        .mockRejectedValue(Object.assign(new Error('resuming'), { number: 40613 })),
    };
    const result = connectWithRetry(mockedPool);
    const rejected = expect(result).rejects.toThrow('resuming');
    await jest.advanceTimersByTimeAsync(100_000);
    await rejected;
    expect(mockedPool.connect.mock.calls.length).toBeLessThanOrEqual(11);
  });

  test('concurrent callers share one in-flight retry loop', async () => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const mockedPool = {
      connect: jest.fn<Promise<ConnectionPool>, []>()
        .mockRejectedValueOnce(Object.assign(new Error('resuming'), { number: 40613 }))
        .mockResolvedValueOnce({} as ConnectionPool),
    };
    const first = connectWithRetry(mockedPool);
    const second = connectWithRetry(mockedPool);
    await jest.advanceTimersByTimeAsync(2000);
    await expect(Promise.all([first, second])).resolves.toEqual([{}, {}]);
    expect(mockedPool.connect).toHaveBeenCalledTimes(2);
  });
});
