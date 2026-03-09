#!/usr/bin/env python3
"""
Migration script to move horaire_id from classes table to ecoles table.

This script performs the following operations in a transaction:
1. Add horaire_id column to ecoles table
2. Populate horaire_id in ecoles from existing classes data
3. Drop horaire_id column from classes table
"""

import asyncio
import sqlite3
from database import DATABASE_URL

async def migrate_horaire_schema():
    """Migrate horaire_id from classes to ecoles table"""
    conn = sqlite3.connect(DATABASE_URL)
    conn.execute("PRAGMA foreign_keys = ON;")

    try:
        # Start transaction
        conn.execute("BEGIN TRANSACTION;")

        # Step 1: Add horaire_id column to ecoles table
        print("Adding horaire_id column to ecoles table...")
        conn.execute("""
            ALTER TABLE ecoles
            ADD COLUMN horaire_id INTEGER REFERENCES horaires(id) ON DELETE RESTRICT;
        """)

        # Step 2: Populate horaire_id in ecoles from existing classes data
        print("Migrating data: setting horaire_id on ecoles from existing classes...")

        # For each school, get the horaire_id from one of its classes
        # Since all classes in a school should have the same horaire_id, we can take any one
        cursor = conn.execute("""
            SELECT DISTINCT e.id as ecole_id, c.horaire_id
            FROM ecoles e
            JOIN classes c ON e.id = c.ecole_id
            ORDER BY e.id
        """)

        ecole_horaires = cursor.fetchall()
        print(f"Found {len(ecole_horaires)} schools with classes")

        # Update each school with its horaire_id
        for ecole_id, horaire_id in ecole_horaires:
            conn.execute("""
                UPDATE ecoles
                SET horaire_id = ?
                WHERE id = ?
            """, (horaire_id, ecole_id))
            print(f"Updated école {ecole_id} with horaire_id {horaire_id}")

        # Step 3: Drop horaire_id column from classes table
        print("Dropping horaire_id column from classes table...")
        conn.execute("ALTER TABLE classes DROP COLUMN horaire_id;")

        # Commit transaction
        conn.commit()
        print("Migration completed successfully!")

        # Verification: Check that all schools now have horaire_id
        cursor = conn.execute("""
            SELECT id, nom, horaire_id
            FROM ecoles
            ORDER BY id
        """)

        schools = cursor.fetchall()
        print("\nVerification - Schools with horaire_id:")
        for school in schools:
            print(f"  ID {school[0]}: {school[1]} -> horaire_id {school[2]}")

    except Exception as e:
        conn.rollback()
        print(f"Migration failed: {e}")
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    asyncio.run(migrate_horaire_schema())