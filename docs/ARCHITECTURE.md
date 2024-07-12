# Architecture: durable intent, duplicate-safe acceptance

A receipt command is authenticated and strictly validated. A transaction locks the authenticated actor for actor/key serialization, checks the payload digest, inserts the receipt and outbox, and commits the replay response. A rollback removes all three.

