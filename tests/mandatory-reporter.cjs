const required = [
  'sample navigation fits 320px',
  'sample navigation fits 768px',
  'sample navigation fits 1440px',
  'onboarding has no serious or critical accessibility violations',
  'service worker serves a fresh navigation and shell assets offline'
];

module.exports = class MandatoryReporter {
  onBegin(config, suite) {
    this.suite = suite;
  }

  onEnd(result) {
    const tests = this.suite.allTests();
    let failed = result.status !== 'passed';
    for (const name of required) {
      const matches = tests.filter(test => test.title === name && test.location.file.endsWith('/tests/browser.spec.cjs'));
      if (matches.length !== 1 || matches[0].expectedStatus !== 'passed' ||
          matches[0].results.length !== 1 || matches[0].results[0].status !== 'passed') {
        console.error(`Mandatory browser test did not pass: ${name}`);
        failed = true;
      }
    }
    for (const test of tests) {
      for (const run of test.results) {
        for (const error of run.errors) console.error(error.message || error);
      }
    }
    console.log(`Browser test run: ${result.status}`);
    return { status: failed ? 'failed' : result.status };
  }
};
