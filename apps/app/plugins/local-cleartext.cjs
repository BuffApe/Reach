/**
 * Android only: lets the app use plain HTTP to the phone's own address (`localhost`, `127.0.0.1`),
 * and nothing else. A test APK from `ape build android` calls the dev API at
 * `http://localhost:4700`, which `adb reverse tcp:4700 tcp:4700` forwards from an emulator or a
 * phone on USB to this computer. Every other address keeps Android's default: HTTPS only.
 * On a phone in someone's hand nothing answers on its own loopback, so a store build loses nothing.
 */
const fs = require('node:fs');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

/** The file's name under `res/xml`, and how the manifest names it. */
const FILE = 'network_security_config.xml';
const RESOURCE = '@xml/network_security_config';

/** Plain HTTP for the phone's own loopback only; no base-config, so all else stays HTTPS only. */
const NETWORK_SECURITY_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>
`;

/** Points the manifest's application at the file. */
function setNetworkSecurityConfig(manifest) {
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  application.$['android:networkSecurityConfig'] = RESOURCE;
  return manifest;
}

/** Writes the file into the generated Android project. */
function writeNetworkSecurityXml(platformProjectRoot) {
  const dir = path.join(platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, FILE), NETWORK_SECURITY_XML);
}

function withLocalCleartext(config) {
  const written = withDangerousMod(config, [
    'android',
    (mod) => {
      writeNetworkSecurityXml(mod.modRequest.platformProjectRoot);
      return mod;
    },
  ]);
  return withAndroidManifest(written, (mod) => {
    setNetworkSecurityConfig(mod.modResults);
    return mod;
  });
}

module.exports = withLocalCleartext;
module.exports.NETWORK_SECURITY_XML = NETWORK_SECURITY_XML;
module.exports.setNetworkSecurityConfig = setNetworkSecurityConfig;
module.exports.writeNetworkSecurityXml = writeNetworkSecurityXml;
