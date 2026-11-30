// On a phone, the Intl formatters Hermes lacks, before anything formats (intl.native.ts).
import './src/intl';
// The themes first: Unistyles computes each stylesheet when its module loads.
import './src/themes.ts';
import 'expo-router/entry';
