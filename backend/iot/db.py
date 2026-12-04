"""PostgreSQL storage for the buoy worker. ChadSurf migrations own the iot schema."""
import os
from contextlib import contextmanager
from contextvars import ContextVar

from psycopg import Error
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

_pool = None
_current = ContextVar("buoy_transaction", default=None)


def open_pool():
    global _pool
    _pool = ConnectionPool(
        os.environ["DATABASE_URL"], min_size=1, max_size=8,
        kwargs={"row_factory": dict_row, "options": "-c search_path=iot"},
        open=True,
    )
    _pool.wait(timeout=10)


def close_pool():
    if _pool:
        _pool.close()


@contextmanager
def transaction():
    active = _current.get()
    if active is not None:
        yield active
        return
    with _pool.connection() as conn:
        token = _current.set(conn)
        try:
            yield conn
        finally:
            _current.reset(token)


def is_db_error(exc):
    return isinstance(exc, Error)


def query(sql, params=()):
    with transaction() as conn:
        return conn.execute(sql.replace("?", "%s"), params).fetchall()


def query_one(sql, params=()):
    with transaction() as conn:
        return conn.execute(sql.replace("?", "%s"), params).fetchone()


def execute(sql, params=()):
    with transaction() as conn:
        conn.execute(sql.replace("?", "%s"), params)


def insert(sql, params=()):
    return query_one(sql + " RETURNING id", params)["id"]


def executemany(sql, values):
    with transaction() as conn, conn.cursor() as cur:
        cur.executemany(sql.replace("?", "%s"), values)


def upsert(table, columns, key, rows):
    # Identifiers are fixed by the ingestion and catalog modules, not HTTP input.
    updates = ", ".join(f"{c} = excluded.{c}" for c in columns if c not in key)
    sql = (f"INSERT INTO {table}({', '.join(columns)}) VALUES ({', '.join('?' for _ in columns)}) "
           f"ON CONFLICT({', '.join(key)}) DO UPDATE SET {updates}")
    executemany(sql, rows)
