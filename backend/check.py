import sqlite3
conn = sqlite3.connect('school_management.db')
rows = conn.execute("SELECT name, sql FROM sqlite_master WHERE type='table' AND sql LIKE '%classes%'").fetchall()
for name, sql in rows:
    print(name)
    print(sql)
    print()