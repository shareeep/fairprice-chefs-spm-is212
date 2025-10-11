import sys
import unittest

try:
    from coverage import Coverage
except ImportError as e:
    sys.stderr.write("coverage is not installed. Install with:\n  pip install coverage\n")
    raise

cov = Coverage(source=["subtasks"], branch=True)
cov.start()

suite = unittest.defaultTestLoader.discover(start_dir=".", pattern="test_*.py")
result = unittest.TextTestRunner(verbosity=2).run(suite)

cov.stop()
cov.save()

print("\n==== Coverage Report (terminal) ====")
cov.report(show_missing=True)

html_dir = "htmlcov"
cov.html_report(directory=html_dir)
print(f"\nHTML coverage report generated at: {html_dir}/index.html")

sys.exit(0 if result.wasSuccessful() else 1)
