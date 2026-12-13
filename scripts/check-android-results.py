"""Fail the debug build if mandatory native tests are missing or skipped."""
from pathlib import Path
import xml.etree.ElementTree as ET

expected_suites = {
    "TransferPolicyTest": {
        "routeAtLimitIsPreserved",
        "oversizedAndEmptyRoutesFailClosed",
        "exportNamesCannotEscapeOrBecomeHiddenPaths",
    },
    "CaptureFilesTest": {
        "capturesStayInsideDedicatedAppCache",
        "cleanupRemovesOnlyExpiredCapturesNotOtherFiles",
    },
    "WalletLifecycleTest": {
        "shortFilePickerVisitKeepsExistingGracePeriod",
        "locksExactlyAtThirtySecondsAndAfterSuspension",
        "repeatedPauseCannotExtendTheGracePeriod",
    },
}
for name, expected in expected_suites.items():
    report = Path(f"android/app/build/test-results/testDebugUnitTest/TEST-app.gobunny.gearbunny.{name}.xml")
    cases = ET.parse(report).getroot().findall("testcase")
    if len(cases) != len(expected) or {case.attrib["name"] for case in cases} != expected:
        raise SystemExit("Native unit test inventory changed or did not execute")
    if any(case.find(tag) is not None for case in cases for tag in ("skipped", "failure", "error")):
        raise SystemExit("Native tests must pass without skips")
print("All 8 mandatory native unit tests passed")
