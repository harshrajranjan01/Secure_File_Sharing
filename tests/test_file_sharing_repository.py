
import mysql.connector
import pytest

from unittest.mock import MagicMock, patch

from backend.database.file_sharing_repository import (
    create_file_share,
    FileShareDatabaseError,
    OwnedFileNotFoundError,
    RecipientNotFoundError,
    ShareAlreadyExistsError,
    SelfShareError,
)


# ============================================================
# Tests for create_file_share()
# ============================================================


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_success(mock_get_connection):
    """Verify successful creation of a file share."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    # File exists, recipient exists, no previous share
    mock_cursor.fetchone.side_effect = [
        {"id": 10},
        {"id": 20},
        None,
    ]

    mock_cursor.lastrowid = 123

    result = create_file_share(
        file_id=10,
        owner_id=1,
        recipient_id=20,
    )

    assert result == 123

    assert mock_cursor.execute.call_count == 4

    insert_call = mock_cursor.execute.call_args_list[3]

    assert "INSERT INTO file_shares" in insert_call.args[0]
    assert insert_call.args[1] == (
        10,
        20,
        "download",
        None,
    )

    mock_connection.commit.assert_called_once()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_already_exists(mock_get_connection):
    """Verify active duplicate shares are rejected."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    mock_cursor.fetchone.side_effect = [
        {"id": 10},
        {"id": 20},
        {
            "id": 123,
            "revoked_at": None,
        },
    ]

    with pytest.raises(ShareAlreadyExistsError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=20,
        )

    assert mock_cursor.execute.call_count == 3

    mock_connection.commit.assert_not_called()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_reactivates_revoked_share(
    mock_get_connection,
):
    """Verify a revoked share is reactivated instead of duplicated."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    mock_cursor.fetchone.side_effect = [
        {"id": 10},
        {"id": 20},
        {
            "id": 123,
            "revoked_at": "2026-01-01 10:00:00",
        },
    ]

    result = create_file_share(
        file_id=10,
        owner_id=1,
        recipient_id=20,
        permission="download",
    )

    assert result == 123

    assert mock_cursor.execute.call_count == 4

    update_call = mock_cursor.execute.call_args_list[3]

    assert "UPDATE file_shares" in update_call.args[0]
    assert update_call.args[1] == (
        "download",
        None,
        123,
    )

    mock_connection.commit.assert_called_once()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_file_not_found(mock_get_connection):
    """Verify sharing fails when the owner does not own the file."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    mock_cursor.fetchone.return_value = None

    with pytest.raises(OwnedFileNotFoundError):
        create_file_share(
            file_id=999,
            owner_id=1,
            recipient_id=20,
        )

    assert mock_cursor.execute.call_count == 1

    mock_connection.commit.assert_not_called()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_recipient_not_found(mock_get_connection):
    """Verify sharing fails when the recipient does not exist."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    mock_cursor.fetchone.side_effect = [
        {"id": 10},
        None,
    ]

    with pytest.raises(RecipientNotFoundError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=999,
        )

    assert mock_cursor.execute.call_count == 2

    mock_connection.commit.assert_not_called()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()


def test_create_file_share_self_sharing():
    """Verify users cannot share files with themselves."""

    with pytest.raises(SelfShareError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=1,
        )


@pytest.mark.parametrize(
    "permission",
    ["edit", "delete", "view", "", None],
)
def test_create_file_share_invalid_permission(permission):
    """Verify unsupported permissions are rejected."""

    with pytest.raises(ValueError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=20,
            permission=permission,
        )


@pytest.mark.parametrize(
    "file_id, owner_id, recipient_id",
    [
        (True, 1, 20),
        (10, False, 20),
        (10, 1, "20"),
        (None, 1, 20),
        (10, 1, None),
        (0, 1, 20),
        (10, -1, 20),
        (10, 1, -20),
    ],
)
def test_create_file_share_invalid_ids(
    file_id,
    owner_id,
    recipient_id,
):
    """Verify invalid IDs are rejected."""

    with pytest.raises(ValueError):
        create_file_share(
            file_id=file_id,
            owner_id=owner_id,
            recipient_id=recipient_id,
        )


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_connection_unavailable(
    mock_get_connection,
):
    """Verify database connection failure is reported."""

    mock_get_connection.return_value = None

    with pytest.raises(FileShareDatabaseError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=20,
        )

    mock_get_connection.assert_called_once()


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_database_error_rolls_back_and_closes(
    mock_get_connection,
):
    """Verify database errors trigger rollback and cleanup."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    mock_cursor.execute.side_effect = mysql.connector.Error(
        "Simulated database error"
    )

    with pytest.raises(FileShareDatabaseError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=20,
        )

    mock_connection.rollback.assert_called_once()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()


@patch("backend.database.file_sharing_repository.get_db_connection")
def test_create_file_share_duplicate_database_error(
    mock_get_connection,
):
    """Verify duplicate-key database errors are translated."""

    mock_connection = MagicMock()
    mock_cursor = MagicMock()

    mock_connection.cursor.return_value = mock_cursor
    mock_get_connection.return_value = mock_connection

    mock_cursor.fetchone.side_effect = [
        {"id": 10},
        {"id": 20},
        None,
    ]

    mock_cursor.execute.side_effect = [
        None,
        None,
        None,
        mysql.connector.IntegrityError(
            errno=1062,
            msg="Duplicate entry",
        ),
    ]

    with pytest.raises(ShareAlreadyExistsError):
        create_file_share(
            file_id=10,
            owner_id=1,
            recipient_id=20,
        )

    mock_connection.rollback.assert_called_once()
    mock_cursor.close.assert_called_once()
    mock_connection.close.assert_called_once()
