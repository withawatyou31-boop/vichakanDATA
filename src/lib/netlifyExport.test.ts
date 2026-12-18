import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { buildNetlifyStandaloneHtml, validateGasWebAppUrl } from './netlifyExport.ts';

test('validateGasWebAppUrl accepts valid GAS /exec URLs and rejects /dev, non-HTTPS, and foreign hosts', () => {
  const validStandard = validateGasWebAppUrl(
    'https://script.google.com/macros/s/AKfycbxTestDeployment12345_abc-XYZ/exec?foo=bar',
  );
  assert.equal(validStandard.valid, true);
  assert.equal(
    validStandard.normalizedUrl,
    'https://script.google.com/macros/s/AKfycbxTestDeployment12345_abc-XYZ/exec',
  );

  const validDomain = validateGasWebAppUrl(
    'https://script.google.com/a/macros/rpk51.ac.th/s/AKfycbxDomainDeploy_01/exec',
  );
  assert.equal(validDomain.valid, true);

  // Reject /dev
  assert.equal(
    validateGasWebAppUrl('https://script.google.com/macros/s/AKfycbx123/dev').valid,
    false,
  );
  // Reject HTTP
  assert.equal(
    validateGasWebAppUrl('http://script.google.com/macros/s/AKfycbx123/exec').valid,
    false,
  );
  // Reject non-Google host & javascript:
  assert.equal(validateGasWebAppUrl('https://evil.example.com/macros/s/abc/exec').valid, false);
  assert.equal(validateGasWebAppUrl('javascript:alert(1)').valid, false);
  assert.equal(validateGasWebAppUrl('').valid, false);
});

test('buildNetlifyStandaloneHtml safely injects validated URL into real /gas/index.html', () => {
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'gas', 'index.html'), 'utf8');
  const testUrl = 'https://script.google.com/macros/s/AKfycbxNetlifyTest_999/exec';
  const built = buildNetlifyStandaloneHtml(indexHtml, testUrl);

  assert.equal(built.ok, true);
  assert.ok(built.html);
  assert.equal(built.html.includes(`window.ADC_GAS_API_URL = "${testUrl}";`), true);

  // Rejects invalid URLs
  assert.equal(buildNetlifyStandaloneHtml(indexHtml, 'https://example.com/exec').ok, false);
});

test('GAS Code.gs and index.html pass syntax check and doPost allowlist matches every callGas() call securely', () => {
  const codeGs = fs.readFileSync(path.resolve(process.cwd(), 'gas', 'Code.gs'), 'utf8');
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'gas', 'index.html'), 'utf8');

  // 1. Validate Code.gs syntax
  new vm.Script(codeGs);

  // 2. Validate every inline <script> block in index.html
  const scriptMatches = [...indexHtml.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  let checkedScripts = 0;
  for (const m of scriptMatches) {
    const src = (m[1] || '').trim();
    if (src) {
      new vm.Script(src);
      checkedScripts += 1;
    }
  }
  assert.ok(checkedScripts >= 2, 'Expected config script + main inline script in index.html');

  // 3. Extract doPost API_ALLOWLIST_ block from Code.gs
  const allowlistMatch = codeGs.match(/var\s+API_ALLOWLIST_\s*=\s*\{([\s\S]*?)\};/);
  assert.ok(allowlistMatch, 'API_ALLOWLIST_ must exist in Code.gs doPost');
  const allowlistBody = allowlistMatch[1];
  const allowedNames = new Set(
    [...allowlistBody.matchAll(/([A-Za-z0-9_]+)\s*:\s*[A-Za-z0-9_]+/g)].map((m) => m[1]),
  );

  // 4. Every callGas('fnName', ...) in index.html must be in doPost API_ALLOWLIST_
  const callGasNames = new Set(
    [...indexHtml.matchAll(/callGas\(\s*'([A-Za-z0-9_]+)'/g)].map((m) => m[1]),
  );
  assert.ok(callGasNames.size >= 18, `Expected >= 18 callGas calls, got ${callGasNames.size}`);
  for (const fn of callGasNames) {
    assert.equal(
      allowedNames.has(fn),
      true,
      `Frontend calls callGas('${fn}') which is missing from Code.gs doPost API_ALLOWLIST_`,
    );
  }

  // 5. Security check: sensitive setup/reset functions must NEVER be in doPost allowlist
  assert.equal(allowedNames.has('setupSystem'), false);
  assert.equal(allowedNames.has('setupSystem_'), false);
  assert.equal(allowedNames.has('resetAdminPasscodeToDefault_'), false);
  assert.equal(allowedNames.has('resetStaffPasscodeToDefault_'), false);
});
