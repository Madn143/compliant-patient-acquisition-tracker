import React, { useEffect, useState } from 'react';
import { Text, Switch, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { ComplianceCheck } from '@cpat/shared';
import { client } from '../../src/client';
import { Button, Card, Shell, State, Title } from '../../src/ui';
const defaults = [
  'No guaranteed results',
  'No patient data in ads',
  'Consent before contact',
  'No pay-per-referral',
  'No misleading testimonials',
  'Doctor-reviewed',
  'Disclaimer present',
  'No cold messaging without permission',
];
type ChecklistItem = Pick<ComplianceCheck, 'id' | 'rule' | 'passed'>;
export default function Compliance() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [checks, setChecks] = useState<ChecklistItem[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  useEffect(() => {
    client.getContentCompliance(Number(id))
      .then(setChecks)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);
  const list = checks.length ? checks : defaults.map((rule) => ({ id: 0, rule, passed: false }));
  function toggle(rule: string, passed: boolean) {
    setChecks(list.map((c) => (c.rule === rule ? { ...c, passed } : c)));
  }
  async function save() {
    try {
      await client.saveContentCompliance(
        Number(id),
        list.map(({ rule, passed }) => ({ rule, passed })),
      );
      setMessage('Checklist saved. Publishing is enabled only when every rule passes.');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function publish() {
    try {
      await client.publishContent(Number(id));
      setMessage('Content published after all checks passed.');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Shell>
      <Title>Compliance checklist</Title>
      <State loading={loading} error={error} empty={false} />
      <Card>
        {list.map((c) => (
          <View
            key={c.rule}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingVertical: 5,
            }}
          >
            <Text style={{ flex: 1 }}>{c.rule}</Text>
            <Switch
              accessibilityLabel={`${c.rule} passed`}
              value={c.passed}
              onValueChange={(v) => toggle(c.rule, v)}
            />
          </View>
        ))}
        <Button label="Save checks" onPress={save} />
        <Button
          label="Publish content"
          disabled={!list.length || list.some((c) => !c.passed)}
          onPress={publish}
        />
        {!!message && <Text accessibilityRole="alert">{message}</Text>}
      </Card>
    </Shell>
  );
}
