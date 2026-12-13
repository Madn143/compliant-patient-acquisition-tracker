'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Content } from '@cpat/shared';
import { CONTENT_TYPES } from '@cpat/shared';
import { getApiClient } from '../../../lib/api';

export default function ContentAdminPage() {
  const [rows, setRows] = useState<Content[]>([]);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [type, setType] = useState<(typeof CONTENT_TYPES)[number]>('Article');
  const [cost, setCost] = useState('0');
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      setRows(await getApiClient().listContent());
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = { title, author_doctor: author, type, cost_spent: Number(cost) };
    try {
      if (editing === null) await getApiClient().createContent(input);
      else await getApiClient().updateContent(editing, input);
      setEditing(null);
      setTitle('');
      setAuthor('');
      setType('Article');
      setCost('0');
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function edit(row: Content) {
    setEditing(row.id);
    setTitle(row.title);
    setAuthor(row.author_doctor);
    setType(row.type);
    setCost(String(row.cost_spent));
  }

  return (
    <section>
      <h1>Content</h1>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <h2>{editing === null ? 'Create draft' : 'Edit draft'}</h2>
        <form onSubmit={save}>
          <label>
            Title
            <input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Doctor author
            <input
              required
              maxLength={160}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
          </label>
          <label>
            Type
            <select
              value={type}
              onChange={(e) => setType(e.target.value as (typeof CONTENT_TYPES)[number])}
            >
              {CONTENT_TYPES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Cost spent
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </label>
          <button type="submit">{editing === null ? 'Create draft' : 'Save draft'}</button>
        </form>
      </div>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Type</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.title}</td>
                <td>{row.type}</td>
                <td>{row.status}</td>
                <td>
                  {row.status === 'Draft' && (
                    <button type="button" onClick={() => edit(row)}>
                      Edit
                    </button>
                  )}{' '}
                  <Link href={`/admin/compliance/${row.id}`}>Compliance</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
