import { StyleSheet, Text, View } from 'react-native';

export default function ProfileScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.body}>
        Supabase Auth integration placeholder for account, saved interests, and contribution history.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    flex: 1,
    padding: 20,
    paddingTop: 72,
  },
  title: {
    color: '#0F172A',
    fontSize: 30,
    fontWeight: '800',
  },
  body: {
    color: '#334155',
    marginTop: 10,
  },
});
