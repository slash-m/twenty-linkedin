module.exports = {
  branches: ['main', 'master'],
  plugins: [
    '@semantic-release/commit-analyzer',
    '@semantic-release/release-notes-generator',
    ['@semantic-release/changelog', {
      changelogFile: 'CHANGELOG.md'
    }],
    ['@semantic-release/exec', {
      prepareCmd: 'node scripts/update-version.js ${nextRelease.version} && npm run build'
    }],
    ['@semantic-release/git', {
      assets: ['CHANGELOG.md', 'manifest.json', 'package.json'],
      message: 'chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}'
    }],
    ['@semantic-release/github', {
      assets: [
        {
          path: 'web-ext-artifacts/*.zip',
          label: 'Firefox Extension'
        }
      ]
    }]
  ]
};
