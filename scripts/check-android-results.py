"""Fail the debug build if mandatory native tests are missing or skipped."""
from pathlib import Path
import xml.etree.ElementTree as ET

report = Path("android/app/build/test-results/testDebugUnitTest/TEST-app.gobunny.gearbunny.TransferPolicyTest.xml")
suite = ET.parse(report).getroot()
expected = {
    "routeAtLimitIsPreserved",
    "oversizedAndEmptyRoutesFailClosed",
    "exportNamesCannotEscapeOrBecomeHiddenPaths",
}
cases = suite.findall("testcase")
if len(cases) != len(expected) or {case.attrib["name"] for case in cases} != expected:
    raise SystemExit("Native unit test inventory changed or did not execute")
if any(case.find(tag) is not None for case in cases for tag in ("skipped", "failure", "error")):
    raise SystemExit("Native tests must pass without skips")
print("All 3 mandatory native unit tests passed")
