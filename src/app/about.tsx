import Constants from 'expo-constants';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function AboutScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">Habit Tracker</ThemedText>
      <ThemedText>{`Version ${Constants.expoConfig?.version ?? '1.0.0'}`}</ThemedText>
      <ThemedText themeColor="textSecondary">
        A small demo app for testing QA swarm flows on simulators.
      </ThemedText>
    </Screen>
  );
}
