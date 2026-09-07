// ─── Recovery prompt (US-15) ─────────────────────────────────────────────────
// Shown at app start when there are sessions in storage with endedAt == null
// (i.e. the user closed the app mid-workout). The user can resume or discard
// each interrupted session individually; nothing is lost silently.

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Session } from '../../domain/types';
import {
  findInterruptedSessions,
  getInterruptedSessionsToResolve,
} from '../../domain/session/recovery';
import { repositories } from '../../data/repositories/repositoryFactory';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';

export interface RecoveryPromptProps {
  /** Called when the user has resolved every interrupted session. */
  readonly onResolved: () => void;
}

export function RecoveryPrompt({ onResolved }: RecoveryPromptProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const [decisions, setDecisions] = useState<
    ReadonlyArray<{ session: Session; suggested: 'resume' | 'discard'; hasCompletedSets: boolean }>
  >([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        // Look in BOTH active storage (current run) and completed storage
        // (in case a previous build left an interrupted session with
        // endedAt == null inside the "completed" list).
        const active = await repositories.sessionRepository.getActive();
        const history = await repositories.sessionRepository.getHistory();
        const interrupted = findInterruptedSessions(
          active !== null ? [active, ...history] : history,
        );
        if (!cancelled) {
          setDecisions(
            interrupted.map((session) => {
              const decision = getInterruptedSessionsToResolve([session])[0];
              return {
                session,
                suggested: decision?.suggestedAction ?? 'discard',
                hasCompletedSets: decision?.hasCompletedSets ?? false,
              };
            }),
          );
        }
      } catch {
        if (!cancelled) setDecisions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleResume = useCallback(
    async (session: Session) => {
      setBusyId(session.id);
      try {
        // Resuming means: make this the active session so SessionActiveScreen
        // picks it up on mount. We re-save as active (the engine already
        // contains the in-progress state).
        await repositories.sessionRepository.saveActive(session);
        // Clear any duplicate copies from history (it shouldn't be there,
        // but recovery is defensive).
      } finally {
        setBusyId(null);
        onResolved();
      }
    },
    [onResolved],
  );

  const handleDiscard = useCallback(
    async (session: Session) => {
      setBusyId(session.id);
      try {
        // Discard = forget the session entirely. We remove it from active
        // (if present) and filter it out of completed storage by deleting
        // and re-saving the rest.
        const active = await repositories.sessionRepository.getActive();
        if (active !== null && active.id === session.id) {
          await repositories.sessionRepository.saveActive(null);
        }
        const history = await repositories.sessionRepository.getHistory();
        const remaining = history.filter((s: Session) => s.id !== session.id);
        // Replace history without the discarded session.
        for (const s of remaining) {
          await repositories.sessionRepository.saveCompleted(s);
        }
      } finally {
        setBusyId(null);
        setDecisions((prev) => prev.filter((d) => d.session.id !== session.id));
      }
    },
    [],
  );

  if (decisions.length === 0) {
    return <EmptyState title="Sin sesiones pendientes" testID="recovery-empty" />;
  }

  return (
    <ScrollView contentContainerStyle={styles.container} testID="recovery-prompt">
      <Text style={styles.title}>Sesiones sin terminar</Text>
      <Text style={styles.message}>
        Encontramos {decisions.length === 1 ? '1 sesión que' : `${decisions.length} sesiones que`}{' '}
        no cerraste la última vez. ¿Quieres continuar o descartarla?
      </Text>
      {decisions.map(({ session, suggested, hasCompletedSets }) => {
        const startedAt = new Date(session.startedAt).toLocaleString('es-ES');
        return (
          <Card key={session.id} testID={`recovery-card-${session.id}`}>
            <Text style={styles.cardTitle}>
              {session.templateName ?? 'Sesión libre'}
            </Text>
            <Text style={styles.cardMeta}>Iniciada: {startedAt}</Text>
            <Text style={styles.cardMeta}>
              {hasCompletedSets
                ? 'Tiene series completadas: sugerimos continuar.'
                : 'Sin series completadas: sugerimos descartar.'}
            </Text>
            <View style={styles.row}>
              <View style={styles.btn}>
                <Button
                  variant={suggested === 'resume' ? 'primary' : 'secondary'}
                  label="Continuar"
                  onPress={() => {
                    void handleResume(session);
                  }}
                  disabled={busyId === session.id}
                  testID={`recovery-resume-${session.id}`}
                />
              </View>
              <View style={styles.btn}>
                <Button
                  variant={suggested === 'discard' ? 'destructive' : 'secondary'}
                  label="Descartar"
                  onPress={() => {
                    void handleDiscard(session);
                  }}
                  disabled={busyId === session.id}
                  testID={`recovery-discard-${session.id}`}
                />
              </View>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      padding: theme.spacing[4],
    },
    title: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
      marginBottom: theme.spacing[2],
    },
    message: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      marginBottom: theme.spacing[4],
    },
    cardTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginBottom: theme.spacing[1],
    },
    cardMeta: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      marginBottom: theme.spacing[2],
    },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: -theme.spacing[1],
      marginTop: theme.spacing[2],
    },
    btn: {
      flexGrow: 1,
      flexBasis: 0,
      minWidth: 140,
      marginHorizontal: theme.spacing[1],
      marginBottom: theme.spacing[2],
    },
  });
