const { existsSync, readFileSync, readdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const capacitorConfigPath = 'capacitor.config.json';
if (!existsSync(capacitorConfigPath)) {
  throw new Error(`Capacitor config not found: ${capacitorConfigPath}`);
}

const capacitorConfig = JSON.parse(readFileSync(capacitorConfigPath, 'utf8'));
if (typeof capacitorConfig.appName !== 'string' || !capacitorConfig.appName.trim()) {
  throw new Error(`Capacitor config must define a non-empty appName: ${capacitorConfigPath}`);
}

const stringsPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (!existsSync(stringsPath)) {
  throw new Error(`Android strings not found: ${stringsPath}. Run "npx cap add android" first.`);
}

const escapeXml = value => value.replace(/[<>&]/g, character => ({
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;'
})[character]);
let strings = readFileSync(stringsPath, 'utf8');
for (const name of ['app_name', 'title_activity_main']) {
  const resource = new RegExp(`<string\\s+name="${name}">[\\s\\S]*?<\\/string>`);
  if (!resource.test(strings)) {
    throw new Error(`Android string resource "${name}" not found in ${stringsPath}`);
  }
  strings = strings.replace(resource, `<string name="${name}">${escapeXml(capacitorConfig.appName)}</string>`);
}
writeFileSync(stringsPath, strings);

const packagePath = 'package.json';
const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
const appVersion = process.env.APP_VERSION || packageJson.version;
const versionMatch = typeof appVersion === 'string'
  ? appVersion.match(/^v?(\d+)\.(\d+)\.(\d+)$/)
  : null;
if (!versionMatch) {
  throw new Error(`App version must use semver MAJOR.MINOR.PATCH: ${appVersion}`);
}

const [, majorText, minorText, patchText] = versionMatch;
const [major, minor, patch] = [majorText, minorText, patchText].map(Number);
if (minor >= 1000 || patch >= 1000) {
  throw new Error(`App version components must be less than 1000: ${appVersion}`);
}
const versionCode = major * 1_000_000 + minor * 1_000 + patch;
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2_100_000_000) {
  throw new Error(`App version cannot be represented as an Android versionCode: ${appVersion}`);
}

const buildGradlePath = path.join('android', 'app', 'build.gradle');
if (!existsSync(buildGradlePath)) {
  throw new Error(`Android build file not found: ${buildGradlePath}. Run "npx cap add android" first.`);
}

let buildGradle = readFileSync(buildGradlePath, 'utf8');
if (!/versionCode\s+\d+/.test(buildGradle) || !/versionName\s+["'][^"']+["']/.test(buildGradle)) {
  throw new Error(`Android version settings not found in ${buildGradlePath}`);
}
buildGradle = buildGradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+["'][^"']+["']/, `versionName "${major}.${minor}.${patch}"`);
writeFileSync(buildGradlePath, buildGradle);

const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (!existsSync(manifestPath)) {
  throw new Error(`Android manifest not found: ${manifestPath}. Run "npx cap add android" first.`);
}

let manifest = readFileSync(manifestPath, 'utf8');
const manifestOpenTag = manifest.match(/<manifest\b[\s\S]*?>/);
if (!manifestOpenTag) {
  throw new Error(`Invalid Android manifest: ${manifestPath}`);
}
const manifestTagEnd = manifest.indexOf(manifestOpenTag[0]) + manifestOpenTag[0].length;

const permissions = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.WAKE_LOCK',
  'android.permission.POST_NOTIFICATIONS'
];
const missingPermissions = permissions.filter(permission =>
  !manifest.includes(`android:name="${permission}"`)
);

if (missingPermissions.length > 0) {
  const permissionTags = missingPermissions
    .map(permission => `\n    <uses-permission android:name="${permission}" />`)
    .join('');
  manifest = `${manifest.slice(0, manifestTagEnd)}${permissionTags}${manifest.slice(manifestTagEnd)}`;
  writeFileSync(manifestPath, manifest);
}

function findMainActivity(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(entryPath);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return entryPath;
    }
  }
  return null;
}

const javaRoot = path.join('android', 'app', 'src', 'main', 'java');
const mainActivityPath = existsSync(javaRoot) ? findMainActivity(javaRoot) : null;
if (!mainActivityPath) {
  throw new Error(`MainActivity.java not found under ${javaRoot}. Run "npx cap add android" first.`);
}

let mainActivity = readFileSync(mainActivityPath, 'utf8');
if (!mainActivity.includes('extends BridgeActivity')) {
  throw new Error(`Unexpected Android activity implementation: ${mainActivityPath}`);
}

if (!/public\s+void\s+onCreate\s*\(\s*Bundle\s+savedInstanceState\s*\)/.test(mainActivity)) {
  const packageStatement = mainActivity.match(/^package\s+[\w.]+;/m);
  if (!packageStatement) {
    throw new Error(`Missing package declaration in ${mainActivityPath}`);
  }

  if (!mainActivity.includes('import android.os.Bundle;')) {
    const insertionPoint = packageStatement.index + packageStatement[0].length;
    mainActivity = `${mainActivity.slice(0, insertionPoint)}\n\nimport android.os.Bundle;${mainActivity.slice(insertionPoint)}`;
  }

  const classOpening = mainActivity.indexOf('{', mainActivity.indexOf('class MainActivity'));
  const classClosing = mainActivity.lastIndexOf('}');
  if (classOpening === -1 || classClosing <= classOpening) {
    throw new Error(`Cannot locate MainActivity class body in ${mainActivityPath}`);
  }

  const onCreate = `
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }
`;
  mainActivity = `${mainActivity.slice(0, classClosing)}${onCreate}${mainActivity.slice(classClosing)}`;
  writeFileSync(mainActivityPath, mainActivity);
}
