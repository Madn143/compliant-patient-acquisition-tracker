import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Content, ContentType } from '@cpat/shared';
import { client } from '../../src/client';
import { Button, Card, Field, Shell, State, Title } from '../../src/ui';

export default function ContentList() {
  const [rows, setRows] = useState<Content[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [editing, setEditing] = useState<number | null>(null);
  const [title, setTitle] = useState(''),
    [author, setAuthor] = useState(''),
    [type, setType] = useState<ContentType>('Article'),
    [cost, setCost] = useState('0');
  const load = () =>
    client.listContent()
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
  }, []);
  function edit(row: Content) {
    setEditing(row.id);
    setTitle(row.title);
    setAuthor(row.author_doctor);
    setType(row.type);
    setCost(String(row.cost_spent));
  }
  async function save() {
    try {
      const payload = { title, author_doctor: author, type, cost_spent: Number(cost) };
      if (editing === null) await client.createContent(payload);
      else await client.updateContent(editing, payload);
      setEditing(null);
      setTitle('');
      setAuthor('');
      setCost('0');
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Shell>
      <Title>Content library</Title>
      <Card>
        <Text style={{ fontWeight: '700' }}>{editing ? 'Edit draft' : 'Create content'}</Text>
        <Field label="Title" value={title} onChangeText={setTitle} />
        <Field label="Doctor author" value={author} onChangeText={setAuthor} />
        <Field
          label="Type (Article, Webinar, or Post)"
          value={type}
          onChangeText={(value) => setType(value as ContentType)}
        />
        <Field label="Cost spent" value={cost} onChangeText={setCost} keyboardType="numeric" />
        <Button
          label={editing ? 'Save draft' : 'Create draft'}
          onPress={save}
          disabled={
            !title.trim() || !author.trim() || !Number.isFinite(Number(cost)) || Number(cost) < 0
          }
        />
        {editing !== null && (
          <Button
            label="Cancel edit"
            onPress={() => {
              setEditing(null);
              setTitle('');
              setAuthor('');
            }}
          />
        )}
      </Card>
      <State loading={loading} error={error} empty={!rows.length} />
      {rows.map((row) => (
        <Card key={row.id}>
          <Text style={{ fontWeight: '700' }}>{row.title}</Text>
          <Text>
            {row.type} · {row.author_doctor} · {row.status}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {row.status === 'Draft' && <Button label="Edit draft" onPress={() => edit(row)} />}
            <Button label="Compliance" onPress={() => router.push(`/content/${row.id}`)} />
            <Button
              label="Publish"
              onPress={async () => {
                try {
                  await client.publishContent(row.id);
                  load();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            />
          </View>
        </Card>
      ))}
    </Shell>
  );
}
