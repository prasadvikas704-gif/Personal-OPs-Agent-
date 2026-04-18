import json
import re

with open('mockData.js', 'r', encoding='utf-8') as f:
    content = f.read()

# We need a proper JSON dump, but mockData.js contains JS-specific constructs like `new Date(...)`.
# Let's extract the JS object by replacing the Date calls with strings.
content = content.replace("new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString()", '"2026-10-10T00:00:00.000Z"')
content = content.replace("new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString()", '"2026-10-14T00:00:00.000Z"')
content = content.replace("new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString()", '"2026-10-15T00:00:00.000Z"')
content = content.replace("new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString()", '"2026-10-17T17:00:00.000Z"')

# It's technically JS, not JSON, so json.loads might fail (e.g. unquoted keys).
# Instead of a complex parser, I'll just copy it directly as a python script to parse or I'll just write the db.json directly.
