declare const require: (id: string) => any;

type GitHubReleaseAsset = {
  name: string;
  browser_download_url: string;
  digest?: string | null;
};

type GitHubRelease = {
  tag_name: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  assets: GitHubReleaseAsset[];
};

const OWNER = "kasra-rostami-1994";
const REPOSITORY = "s2s-persian";
const CURRENT_VERSION = "0.2.0";
const PACKAGE_NAME = "S2S-Persian.ccx";

function compareVersions(left: string, right: string): number {
  const normalize = (value: string) => value.replace(/^v/i, "").split(/[+-]/, 1)[0]
    .split(".").map((part) => Number.parseInt(part, 10) || 0);
  const a = normalize(left);
  const b = normalize(right);
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function getLatestRelease(): Promise<GitHubRelease> {
  const response = await fetch(
    `https://api.github.com/repos/${OWNER}/${REPOSITORY}/releases/latest`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      }
    }
  );

  if (response.status === 404) {
    throw new Error("No stable release has been published yet.");
  }
  if (!response.ok) {
    throw new Error(`GitHub update check failed (HTTP ${response.status}).`);
  }

  return await response.json() as GitHubRelease;
}

export async function checkAndInstallUpdate(
  onStatus: (message: string) => void
): Promise<void> {
  onStatus("Checking GitHub for a stable release…");
  const release = await getLatestRelease();

  if (release.draft || release.prerelease) {
    onStatus("No stable update is available.");
    return;
  }

  const remoteVersion = release.tag_name.replace(/^v/i, "");
  if (compareVersions(remoteVersion, CURRENT_VERSION) <= 0) {
    onStatus(`S2S Persian is up to date (v${CURRENT_VERSION}).`);
    return;
  }

  const asset = release.assets.find((item) => item.name === PACKAGE_NAME);
  if (!asset) {
    throw new Error(`Release v${remoteVersion} does not contain ${PACKAGE_NAME}.`);
  }

  const expectedDigest = asset.digest?.match(/^sha256:([a-f0-9]{64})$/i)?.[1]?.toLowerCase();
  if (!expectedDigest) {
    throw new Error("The release has no SHA-256 asset digest. Installation was stopped for safety.");
  }

  onStatus(`Update v${remoteVersion} found. Downloading installer…`);
  const download = await fetch(asset.browser_download_url);
  if (!download.ok) {
    throw new Error(`Update download failed (HTTP ${download.status}).`);
  }

  const installerBytes = await download.arrayBuffer();
  if (installerBytes.byteLength < 1024) {
    throw new Error("The downloaded installer is unexpectedly small.");
  }

  onStatus("Verifying installer integrity…");
  const actualDigest = await sha256Hex(installerBytes);
  if (actualDigest !== expectedDigest) {
    throw new Error("Installer checksum verification failed. The file was not opened.");
  }

  const { localFileSystem } = require("uxp").storage;
  const temporaryFolder = await localFileSystem.getTemporaryFolder();
  const installer = await temporaryFolder.createFile(PACKAGE_NAME, { overwrite: true });
  await installer.write(installerBytes);

  const { shell } = require("uxp");
  onStatus("Verified. Opening the Adobe installer — confirm Install in Creative Cloud Desktop.");
  const openResult = await shell.openPath(
    installer.nativePath,
    "Open the verified S2S Persian update package in Adobe Creative Cloud Desktop."
  );

  if (openResult !== "") {
    throw new Error(openResult || "Adobe Creative Cloud Desktop did not open the installer.");
  }

  onStatus(`Update v${remoteVersion} downloaded and verified. Finish installation in Creative Cloud Desktop, then restart Premiere Pro.`);
}
