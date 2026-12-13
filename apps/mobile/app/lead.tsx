import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Content } from '@cpat/shared';
import { client } from '../src/client';
import { Button, Card, Field, Shell, State, Title, colors } from '../src/ui';
export default function Lead() {
  const [contents, setContents] = useState<Content[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [content, setContent] = useState('1'),
    [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [consent, setConsent] = useState(false),
    [message, setMessage] = useState('');
  useEffect(() => {
    client.listContent()
      .then(setContents)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  async function submit() {
    try {
      await client.createLead({
        content_id: Number(content),
        name,
        email,
        consent_given: consent,
      });
      setMessage('Demo lead saved with consent.');
      setName('');
      setEmail('');
      setConsent(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Shell>
      <Title>Capture a demo lead</Title>
      <Text style={{ color: colors.muted }}>
        Use fictional contact details only. Consent must be explicitly checked before saving.
      </Text>
      <State loading={loading} error={error} empty={!contents.length} />
      <Card>
        <Text style={{ fontWeight: '700' }}>Choose content</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {contents.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: content === String(item.id) }}
              onPress={() => setContent(String(item.id))}
              style={{
                padding: 10,
                borderRadius: 8,
                backgroundColor: content === String(item.id) ? colors.accent : '#e6eeee',
              }}
            >
              <Text style={{ color: content === String(item.id) ? '#fff' : colors.ink }}>
                {item.title}
              </Text>
            </Pressable>
          ))}
        </View>
        <Field label="Demo name" value={name} onChangeText={setName} />
        <Field
          label="Demo email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
        />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent }}
          onPress={() => setConsent((v) => !v)}
          style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 10 }}
        >
          <Text style={{ fontSize: 20 }}>{consent ? '☑' : '□'}</Text>
          <Text style={{ flex: 1 }}>
            I agree to be contacted about this demo request. I understand I can withdraw permission
            at any time.
          </Text>
        </Pressable>
        <Button
          label="Save demo lead"
          onPress={submit}
          disabled={!consent || !name.trim() || !email.includes('@')}
        />
        {!!message && <Text accessibilityRole="alert">{message}</Text>}
      </Card>
    </Shell>
  );
}
