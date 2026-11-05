
import mysql.connector

from backend.database.connection import get_db_connection


# ---------------------------------------------------------
# Custom exceptions
# ---------------------------------------------------------

class FileShareError(Exception):
    """Base exception for file-sharing errors."""
    pass


class FileShareDatabaseError(FileShareError):
    """Raised when a database operation fails."""
    pass


class OwnedFileNotFoundError(FileShareError):
    """Raised when the file does not exist or is not owned by the user."""
    pass


class RecipientNotFoundError(FileShareError):
    """Raised when the recipient account does not exist."""
    pass


class ShareAlreadyExistsError(FileShareError):
    """Raised when an active share already exists."""
    pass


class SelfShareError(FileShareError):
    """Raised when a user tries to share a file with themselves."""
    pass


# ---------------------------------------------------------


def create_file_share(
    file_id: int,
    owner_id: int,
    recipient_id: int,
    permission: str = "download",
    expires_at=None,
) -> int:

    # 1. Validate IDs
    if any(type(value) is not int or value <= 0
           for value in (file_id, owner_id, recipient_id)):
        raise ValueError("File and user IDs must be positive integers.")

    # 2. Prevent self-sharing
    if owner_id == recipient_id:
        raise SelfShareError("A user cannot share a file with themselves.")

    # 3. Validate permission
    if permission != "download":
        raise ValueError("Invalid permission. Only 'download' is supported.")

    connection = None
    cursor = None

    try:
        # 4. Connect to the database
        connection = get_db_connection()

        if connection is None:
            raise FileShareDatabaseError(
                "Could not establish a database connection."
            )

        cursor = connection.cursor(dictionary=True)

        # 5. Verify file ownership
        cursor.execute(
            """
            SELECT id
            FROM files
            WHERE id = %s AND user_id = %s
            """,
            (file_id, owner_id),
        )

        file_record = cursor.fetchone()

        if file_record is None:
            raise OwnedFileNotFoundError(
                "File does not exist or does not belong to the owner."
            )

        # 6. Verify recipient exists
        cursor.execute(
            """
            SELECT id
            FROM users
            WHERE id = %s
            """,
            (recipient_id,),
        )

        recipient = cursor.fetchone()

        if recipient is None:
            raise RecipientNotFoundError(
                "Recipient account does not exist."
            )

        # 7. Check for an existing share
        cursor.execute(
            """
            SELECT id, revoked_at
            FROM file_shares
            WHERE file_id = %s AND recipient_id = %s
            """,
            (file_id, recipient_id),
        )

        existing_share = cursor.fetchone()

        if existing_share is not None:

            # An active share already exists
            if existing_share["revoked_at"] is None:
                raise ShareAlreadyExistsError(
                    "This file has already been shared with this user."
                )

            # Reactivate a previously revoked share
            cursor.execute(
                """
                UPDATE file_shares
                SET
                    permission = %s,
                    expires_at = %s,
                    revoked_at = NULL
                WHERE id = %s
                """,
                (
                    permission,
                    expires_at,
                    existing_share["id"],
                ),
            )

            connection.commit()

            return existing_share["id"]

        # 8. Create a new share
        cursor.execute(
            """
            INSERT INTO file_shares (
                file_id,
                recipient_id,
                permission,
                expires_at
            )
            VALUES (%s, %s, %s, %s)
            """,
            (
                file_id,
                recipient_id,
                permission,
                expires_at,
            ),
        )

        share_id = cursor.lastrowid

        connection.commit()

        return share_id

    except mysql.connector.Error as error:

        if connection is not None:
            try:
                connection.rollback()
            except mysql.connector.Error:
                pass

        # Unique constraint prevents duplicate file-recipient records
        if error.errno == 1062:
            raise ShareAlreadyExistsError(
                "A share record already exists for this file and recipient."
            ) from error

        raise FileShareDatabaseError(
            "A database error occurred while creating the file share."
        ) from error

    except Exception:
        if connection is not None:
            try:
                connection.rollback()
            except mysql.connector.Error:
                pass

        raise

    finally:
        if cursor is not None:
            try:
                cursor.close()
            except mysql.connector.Error:
                pass

        if connection is not None:
            try:
                connection.close()
            except mysql.connector.Error:
                pass
