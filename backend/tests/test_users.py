"""
These tests verify user onboarding and administrative user-management behaviors.
They matter because user synchronization and role/status controls gate all protected features.
"""

from typing import Any, Dict

import pytest
from fastapi import status
from psycopg2.extras import RealDictCursor


def _token_payload_for(user: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "firebase_uid": user["firebase_uid"],
        "email": user["email"],
        "claims": {},
    }


def test_users_sync_creates_new_user_with_default_viewer_role(auth_client, monkeypatch):
    async def _valid_token(_: str) -> Dict[str, Any]:
        return {
            "firebase_uid": "firebase-user-1",
            "email": "new-user@example.com",
            "claims": {},
        }

    monkeypatch.setattr("routers.users.verify_firebase_token", _valid_token)

    response = auth_client.post(
        "/users/sync",
        headers={"Authorization": "Bearer valid-token"},
        json={
            "firebase_uid": "firebase-user-1",
            "email": "new-user@example.com",
            "name": "New User",
        },
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["role"] == "viewer"


def test_users_sync_for_existing_firebase_uid_returns_existing_user(auth_client, monkeypatch):
    async def _valid_token(_: str) -> Dict[str, Any]:
        return {
            "firebase_uid": "firebase-user-2",
            "email": "same-user@example.com",
            "claims": {},
        }

    monkeypatch.setattr("routers.users.verify_firebase_token", _valid_token)

    first = auth_client.post(
        "/users/sync",
        headers={"Authorization": "Bearer valid-token"},
        json={
            "firebase_uid": "firebase-user-2",
            "email": "same-user@example.com",
            "name": "Same User",
        },
    )
    second = auth_client.post(
        "/users/sync",
        headers={"Authorization": "Bearer valid-token"},
        json={
            "firebase_uid": "firebase-user-2",
            "email": "same-user@example.com",
            "name": "Same User",
        },
    )

    assert first.json()["id"] == second.json()["id"]


def _sync(auth_client, monkeypatch, uid: str, email: str, verified: bool):
    async def _token(_: str) -> Dict[str, Any]:
        return {"firebase_uid": uid, "email": email, "claims": {"email_verified": verified}}

    monkeypatch.setattr("routers.users.verify_firebase_token", _token)
    return auth_client.post(
        "/users/sync",
        headers={"Authorization": "Bearer valid-token"},
        json={"firebase_uid": uid, "email": email, "name": "Test User"},
    )


@pytest.mark.parametrize(
    "email",
    ["admin@anywhere.example", "admin+x@anywhere.example", "analyst@anywhere.example", "admin@finance.dev"],
)
@pytest.mark.parametrize("verified", [True, False])
def test_signing_up_with_a_role_like_email_only_gives_viewer(auth_client, monkeypatch, email, verified):
    response = _sync(auth_client, monkeypatch, "outsider", email, verified)

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["role"] == "viewer"


@pytest.mark.parametrize("env_key, role", [("ADMIN_ROLE_EMAILS", "admin"), ("ANALYST_ROLE_EMAILS", "analyst")])
def test_configured_email_gets_its_role_only_once_verified(auth_client, monkeypatch, env_key, role):
    monkeypatch.setenv(env_key, "owner@example.com, second@example.com")

    unverified = _sync(auth_client, monkeypatch, "uid-1", "owner@example.com", False)
    verified = _sync(auth_client, monkeypatch, "uid-2", "second@example.com", True)

    assert unverified.json()["role"] == "viewer"
    assert verified.json()["role"] == role


def test_role_set_by_an_admin_survives_the_next_request_and_sync(
    auth_client, db_connection, viewer_user, monkeypatch
):
    with db_connection.cursor() as cursor:
        cursor.execute("UPDATE users SET role = 'analyst' WHERE id = %s", (viewer_user["id"],))
    db_connection.commit()

    async def _token(_: str) -> Dict[str, Any]:
        return _token_payload_for(viewer_user)

    monkeypatch.setattr("auth.dependencies.verify_firebase_token", _token)
    me = auth_client.get("/users/me", headers={"Authorization": "Bearer valid-token"})
    synced = _sync(auth_client, monkeypatch, viewer_user["firebase_uid"], viewer_user["email"], False)

    assert me.json()["role"] == "analyst"
    assert synced.json()["role"] == "analyst"


def test_new_firebase_account_takes_over_an_email_only_when_verified(
    auth_client, admin_user, monkeypatch
):
    unverified = _sync(auth_client, monkeypatch, "new-uid", admin_user["email"], False)
    verified = _sync(auth_client, monkeypatch, "new-uid", admin_user["email"], True)

    assert unverified.status_code == status.HTTP_403_FORBIDDEN
    assert verified.status_code == status.HTTP_200_OK
    assert verified.json()["id"] == admin_user["id"]
    assert verified.json()["role"] == "admin"


def test_users_me_returns_authenticated_users_data(client, mock_current_user, viewer_user):
    mock_current_user(user=viewer_user)

    response = client.get("/users/me")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == viewer_user["id"]


def test_users_list_is_forbidden_for_viewer(client, mock_current_user, viewer_user):
    mock_current_user(user=viewer_user)

    response = client.get("/users")

    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_users_list_is_forbidden_for_analyst(client, mock_current_user, analyst_user):
    mock_current_user(user=analyst_user)

    response = client.get("/users")

    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_users_list_returns_all_users_for_admin(client, mock_current_user, admin_user, viewer_user, analyst_user):
    mock_current_user(user=admin_user)

    response = client.get("/users")

    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 3


def test_patch_user_role_by_admin_changes_role(client, mock_current_user, admin_user, viewer_user):
    mock_current_user(user=admin_user)

    response = client.patch(f"/users/{viewer_user['id']}/role", json={"role": "analyst"})

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["role"] == "analyst"


def test_patch_user_role_by_non_admin_returns_403(client, mock_current_user, analyst_user, viewer_user):
    mock_current_user(user=analyst_user)

    response = client.patch(f"/users/{viewer_user['id']}/role", json={"role": "admin"})

    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_patch_user_status_by_admin_sets_user_inactive(client, mock_current_user, admin_user, viewer_user):
    mock_current_user(user=admin_user)

    response = client.patch(f"/users/{viewer_user['id']}/status", json={"status": "inactive"})

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["status"] == "inactive"


def test_inactive_user_making_request_receives_403(auth_client, db_connection, viewer_user, monkeypatch):
    with db_connection.cursor() as cursor:
        cursor.execute("UPDATE users SET status = 'inactive' WHERE id = %s", (viewer_user["id"],))
    db_connection.commit()

    async def _valid_token(_: str) -> Dict[str, Any]:
        return _token_payload_for(viewer_user)

    monkeypatch.setattr("auth.dependencies.verify_firebase_token", _valid_token)

    response = auth_client.get("/users/me", headers={"Authorization": "Bearer valid-token"})

    assert response.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.parametrize("path, change", [("role", {"role": "viewer"}), ("status", {"status": "inactive"})])
def test_admin_cannot_lock_themselves_out(client, mock_current_user, admin_user, path, change):
    mock_current_user(user=admin_user)

    response = client.patch(f"/users/{admin_user['id']}/{path}", json=change)

    assert response.status_code == status.HTTP_400_BAD_REQUEST
