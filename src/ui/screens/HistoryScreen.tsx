// ─── History screen — H-01 ─────────────────────────────────────────────────────
// Lista de sesiones completadas (sessionRepository.getHistory(), ya ordenadas
// de más reciente a más antigua). Cada card: plantilla, fecha dd/mm/yyyy HH:mm,
// duración, nº de series completadas y volumen total (unidad = preferences).
// Tap → H-02. Papelera por card → BottomSheet de confirmación (patrón P-05).
//
// El volumen NUNCA se calcula aquí: se delega en domain/volume.ts a través de
// los helpers puros de ui/stats.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, EmptyState, Header, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { Session } from '../../domain/types';
import { calculateSessionVolume } from '../../domain/volume';
import { formatSessionDate } from '../stats/statsHelpers';

type Nav = StackNavigationProp<RootStackParamList, 'Tabs'>;

/** Duration ms → "42:18" or "1:02:45". Same style as the session chronometer. */
function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number): string => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** Completed-set counter: sets marked completed, time-based included. */
function countCompletedSets(session: Session): number {
  let count = 0;
  for (const result of session.results) {
    for (const set of result.sets) {
      if (set.completed) count++;
    }
  }
  return count;
}

function HistoryCard({
  session,
  unit,
  onPress,
  onDelete,
}: {
  readonly session: Session;
  readonly unit: 'kg' | 'lb';
  readonly onPress: () => void;
  readonly onDelete: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const volume = calculateSessionVolume(session).total;
  const completedSets = countCompletedSets(session);
  const durationMs =
    session.endedAt !== undefined && session.endedAt !== null
      ? Math.max(0, session.endedAt - session.startedAt)
      : 0;

  return (
    <View>
      <Card
        variant="interactive"
        onPress={onPress}
        style={styles.card}
        accessibilityLabel={`Sesión ${session.templateName ?? 'libre'} del ${formatSessionDate(session.startedAt)}`}
        testID={`history-item-${session.id}`}
      >
        <View style={styles.cardRow}>
          <View style={styles.cardLeft}>
            <Text style={styles.cardName}>{session.templateName ?? 'Sesión libre'}</Text>
            <Text style={styles.cardMeta}>
              {completedSets} series · {volume.toFixed(volume % 1 === 0 ? 0 : 1)} {unit}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </View>
        <View style={styles.cardFooter}>
          <Text style={styles.cardFooterText}>
            {formatSessionDate(session.startedAt)} · {formatDuration(durationMs)}
          </Text>
          <Pressable
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={`Borrar sesión del ${formatSessionDate(session.startedAt)}`}
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            testID={`history-delete-${session.id}`}
          >
            <Text style={styles.deleteIcon}>🗑</Text>
          </Pressable>
        </View>
      </Card>
    </View>
  );
}

export function HistoryScreen(): React.JSX.Element {
  const { theme, preferences } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const unit = preferences.weightUnit;

  const [sessions, setSessions] = useState<readonly Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<Session | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('success');

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      // getHistory() devuelve SOLO sesiones completadas, orden descendente.
      const history = await repositories.sessionRepository.getHistory();
      setSessions(history);
    } catch {
      setToastMsg('No se pudo cargar el historial');
      setToastVariant('error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Reload on focus so a just-finished session appears without app restart.
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      void load();
    });
    return unsubscribe;
  }, [navigation, load]);

  const handleDeleteConfirm = useCallback(async () => {
    const target = pendingDelete;
    if (!target) return;
    setIsDeleting(true);
    try {
      await repositories.sessionRepository.delete(target.id);
      setPendingDelete(null);
      setToastMsg('Sesión borrada');
      setToastVariant('success');
      await load();
    } catch {
      setToastMsg('Error al borrar la sesión');
      setToastVariant('error');
    } finally {
      setIsDeleting(false);
    }
  }, [pendingDelete, load]);

  const handleOpenDetail = useCallback(
    (sessionId: string) => {
      navigation.navigate('SessionDetail', { sessionId });
    },
    [navigation],
  );

  const handleGoToTemplates = useCallback(() => {
    navigation.navigate('Tabs');
  }, [navigation]);

  return (
    <View style={styles.container}>
      <Header title="Historial" testID="history-header" />
      {isLoading ? (
        <View style={styles.center}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      ) : sessions.length === 0 ? (
        <ScrollView contentContainerStyle={styles.emptyContainer}>
          <EmptyState
            icon="🕐"
            title="Tu primera sesión te espera"
            message="Cuando completes un entrenamiento aparecerá aquí, ordenado de más reciente a más antiguo."
            ctaLabel="Ver plantillas"
            onCtaPress={handleGoToTemplates}
            testID="history-empty"
          />
        </ScrollView>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <HistoryCard
              session={item}
              unit={unit}
              onPress={() => handleOpenDetail(item.id)}
              onDelete={() => setPendingDelete(item)}
            />
          )}
          contentContainerStyle={styles.list}
          testID="history-list"
        />
      )}

      <BottomSheet
        visible={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="¿Borrar sesión?"
        testID="history-delete-sheet"
      >
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>
            {pendingDelete !== null
              ? `Se borrará la sesión "${pendingDelete.templateName ?? 'libre'}" del ${formatSessionDate(pendingDelete.startedAt)}. Esta acción no se puede deshacer.`
              : ''}
          </Text>
          <View style={styles.sheetActions}>
            <View style={styles.sheetActionWrap}>
              <Button
                variant="secondary"
                label="Cancelar"
                onPress={() => setPendingDelete(null)}
                testID="history-delete-cancel"
              />
            </View>
            <View style={styles.sheetActionWrap}>
              <Button
                variant="destructive"
                label="Borrar"
                onPress={() => void handleDeleteConfirm()}
                loading={isDeleting}
                disabled={isDeleting}
                testID="history-delete-confirm"
              />
            </View>
          </View>
        </View>
      </BottomSheet>

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant={toastVariant}
        onDismiss={() => setToastMsg('')}
        testID="history-toast"
      />
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    muted: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    emptyContainer: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    list: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    card: {
      paddingVertical: theme.spacing[3],
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardLeft: {
      flex: 1,
    },
    cardName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      marginTop: 2,
    },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: theme.spacing[2],
    },
    cardFooterText: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
      flex: 1,
    },
    deleteIcon: {
      fontSize: 16,
      paddingHorizontal: theme.spacing[2],
      minHeight: 44,
      lineHeight: 44,
    },
    chevron: {
      fontSize: 24,
      color: theme.colors.onBgFaint,
      marginLeft: theme.spacing[2],
    },
    sheetBody: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    sheetText: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    sheetActions: {
      flexDirection: 'row',
      gap: theme.spacing[3],
      marginTop: theme.spacing[2],
    },
    sheetActionWrap: {
      flex: 1,
    },
  });
