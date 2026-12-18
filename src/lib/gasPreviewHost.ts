/**
 * Preview-only bridge injector for running the genuine /gas/index.html inside the
 * AI Studio interactive preview iframe without adding any mock code to /gas/index.html.
 *
 * When deployed to Google Apps Script, /gas/index.html runs natively against
 * window.google.script.run provided by Apps Script HtmlService.
 */
export function buildPreviewSrcDoc(rawGasIndexHtml: string): string {
  const bridgeScript = `
<script>
(function () {
  var pending = {};
  var seq = 0;

  window.addEventListener('message', function (event) {
    var msg = event.data;
    if (!msg || msg.type !== 'ADC_GAS_RESPONSE') return;
    var entry = pending[msg.callId];
    if (!entry) return;
    delete pending[msg.callId];
    if (msg.ok) {
      if (entry.onSuccess) entry.onSuccess(msg.result);
    } else {
      if (entry.onFailure) entry.onFailure(new Error(msg.error || 'Backend error'));
    }
  });

  function createRunner(onSuccess, onFailure) {
    var methods = [
      'getPublicInitialData',
      'recordDownloadClick',
      'loginAdmin',
      'logoutAdmin',
      'changeAdminPasscode',
      'getStaffUsers',
      'saveStaffUser',
      'toggleStaffUserStatus',
      'deleteStaffUser',
      'getAdminDashboardData',
      'saveDocument',
      'bulkImportDocuments',
      'toggleDocumentStatus',
      'softDeleteDocument',
      'restoreDocument',
      'saveCategory',
      'toggleCategoryStatus',
      'saveAcademicYear',
      'toggleAcademicYearStatus',
      'exportDocumentsCsv',
      'exportBackupJson'
    ];

    var runner = {
      withSuccessHandler: function (fn) {
        return createRunner(fn, onFailure);
      },
      withFailureHandler: function (fn) {
        return createRunner(onSuccess, fn);
      }
    };

    methods.forEach(function (name) {
      runner[name] = function () {
        var args = Array.prototype.slice.call(arguments);
        var callId = 'call_' + (++seq);
        pending[callId] = { onSuccess: onSuccess, onFailure: onFailure };
        window.parent.postMessage({
          type: 'ADC_GAS_CALL',
          callId: callId,
          fnName: name,
          args: args
        }, '*');
      };
    });

    return runner;
  }

  window.google = {
    script: {
      run: createRunner(null, null)
    }
  };
})();
</script>
`;

  const headCloseIdx = rawGasIndexHtml.indexOf('</head>');
  if (headCloseIdx === -1) {
    return bridgeScript + rawGasIndexHtml;
  }
  return (
    rawGasIndexHtml.slice(0, headCloseIdx) +
    bridgeScript +
    rawGasIndexHtml.slice(headCloseIdx)
  );
}
