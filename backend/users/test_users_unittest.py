import sys
import types
import importlib
import unittest
from unittest.mock import MagicMock

# --------- Fake Supabase Objects ---------------------------------
class FakeAuthUser:
    def __init__(self, id_, email):
        self.id = id_
        self.email = email


class FakeAuthAdmin:
    def __init__(self, storage):
        # storage is a dict with key 'auth_users' -> list of dicts {'id','email'}
        self.storage = storage

    def list_users(self):
        # return simple list of objects with 'email' attribute
        return [types.SimpleNamespace(email=u['email']) for u in self.storage.get('auth_users', [])]

    def create_user(self, payload):
        # payload is expected to be a dict with 'email' and 'password'
        email = payload.get('email')
        # Simulate duplicate check
        for u in self.storage.get('auth_users', []):
            if u['email'] == email:
                raise RuntimeError('User already registered')
        # create a new id
        new_id = f'UID-{len(self.storage.get("auth_users", []))+1}'
        self.storage.setdefault('auth_users', []).append({'id': new_id, 'email': email})
        return types.SimpleNamespace(user=types.SimpleNamespace(id=new_id))

    def delete_user(self, user_id):
        arr = self.storage.get('auth_users', [])
        for i, u in enumerate(arr):
            if u['id'] == user_id:
                del arr[i]
                return


class FakeTable:
    def __init__(self, storage, name, simulate_insert_failure=False):
        self.storage = storage
        self.name = name
        self._filter = None
        self._insert_payload = None
        self._simulate_insert_failure = simulate_insert_failure

    def select(self, cols):
        # store projection (unused but kept)
        self._select_cols = cols
        return self

    def eq(self, key, value):
        # store filter
        self._filter = (key, value)
        return self

    def insert(self, payload):
        self._insert_payload = payload
        return self

    def execute(self):
        # SELECT behavior
        if self._insert_payload is None:
            # return matching rows according to filter
            rows = list(self.storage.get('user_profiles', {}).values())
            if self._filter:
                k, v = self._filter
                rows = [r for r in rows if r.get(k) == v]
            return types.SimpleNamespace(data=rows)
        # INSERT behavior
        if self._simulate_insert_failure:
            raise RuntimeError('Simulated insert failure')
        payload = dict(self._insert_payload)
        user_id = payload.get('user_id') or f'UIDP-{len(self.storage.get("user_profiles", {}))+1}'
        payload['user_id'] = user_id
        self.storage.setdefault('user_profiles', {})[user_id] = payload
        return types.SimpleNamespace(data=[payload])


class FakeSupabaseClient:
    def __init__(self, storage, simulate_insert_failure=False):
        self._storage = storage
        self.auth = types.SimpleNamespace(admin=FakeAuthAdmin(self._storage))
        self._simulate_insert_failure = simulate_insert_failure

    def table(self, name):
        return FakeTable(self._storage, name, simulate_insert_failure=self._simulate_insert_failure)


# --------- Test Loader Utility ----------------------------------

def load_app_with_fake(storage=None, simulate_insert_failure=False):
    # Storage is a dict used to hold 'auth_users' and 'user_profiles'
    if storage is None:
        storage = {}
    # Create a fake 'supabase' module to satisfy backend import
    fake_supabase_module = types.ModuleType('supabase')
    def create_client(url, key):
        return FakeSupabaseClient(storage, simulate_insert_failure=simulate_insert_failure)
    fake_supabase_module.create_client = create_client
    # Also provide Client symbol to satisfy imports
    fake_supabase_module.Client = object
    sys.modules['supabase'] = fake_supabase_module

    # Now import users module
    import users
    importlib.reload(users)
    return users, users.app, storage


# --------- Tests -----------------------------------------------
class TestUsersAPI(unittest.TestCase):
    def setUp(self):
        self.users_module, self.app, self.storage = load_app_with_fake()
        self.client = self.app.test_client()

    def tearDown(self):
        # clear storage
        self.storage.clear()

    def test_get_all_users_empty(self):
        r = self.client.get('/get_all_users')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json(), [])

    def test_create_user_missing_fields(self):
        r = self.client.post('/create_user', json={})
        self.assertEqual(r.status_code, 400)
        self.assertIn('Missing required field', r.get_json().get('error', ''))

    def test_create_user_invalid_role(self):
        payload = {'email': 'a@b.com', 'username': 'user', 'role': 'Invalid', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 400)
        self.assertIn('Invalid role', r.get_json().get('error', ''))

    def test_create_user_invalid_email(self):
        payload = {'email': 'bademail', 'username': 'user', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 400)
        self.assertIn('Invalid email format', r.get_json().get('error', ''))

    def test_create_user_email_exists(self):
        # pre-populate auth users
        self.storage['auth_users'] = [{'id': 'UID-1', 'email': 'a@b.com'}]
        payload = {'email': 'a@b.com', 'username': 'newuser', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 409)
        self.assertIn('Email already exists', r.get_json().get('error', ''))

    def test_create_user_username_exists(self):
        # pre-populate profile
        self.storage['user_profiles'] = {'U1': {'user_id': 'U1', 'username': 'taken'}}
        payload = {'email': 'new@b.com', 'username': 'taken', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 409)
        self.assertIn('Username already exists', r.get_json().get('error', ''))

    def test_create_user_success_and_profile_inserted(self):
        payload = {'email': 'new@b.com', 'username': 'newuser', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 201)
        body = r.get_json()
        self.assertIn('user_id', body)
        self.assertEqual(body['email'], payload['email'])
        self.assertEqual(body['username'], payload['username'])
        self.assertEqual(body['temp_password'], 'spm123')
        # ensure profile stored
        profiles = self.storage.get('user_profiles', {})
        self.assertTrue(any(p['username'] == 'newuser' for p in profiles.values()))

    def test_get_user_not_found(self):
        r = self.client.get('/get_user/NOPE')
        self.assertEqual(r.status_code, 404)

    def test_get_user_found(self):
        # create via API
        payload = {'email': 'uu@b.com', 'username': 'found', 'role': 'Staff', 'department': 'd', 'team': 't'}
        create = self.client.post('/create_user', json=payload)
        uid = create.get_json()['user_id']
        r = self.client.get(f'/get_user/{uid}')
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data['username'], 'found')

    def test_get_users_filters(self):
        # insert couple profiles
        self.storage['user_profiles'] = {
            'U1': {'user_id': 'U1', 'username': 'a', 'role': 'Staff', 'department':'d','team':'t'},
            'U2': {'user_id': 'U2', 'username': 'b', 'role': 'HR', 'department':'d','team':'t'},
        }
        r = self.client.get('/get_users?currentUserRole=Staff')
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        # staff role should only see staff users
        self.assertTrue(all(u['role'] == 'Staff' for u in data))
        # test currentUserId exclusion
        r2 = self.client.get('/get_users?currentUserRole=HR&currentUserId=U2')
        data2 = r2.get_json()
        self.assertTrue(all(u['user_id'] != 'U2' for u in data2))

    def test_get_users_empty(self):
        # when there are no profiles, get_users should return an empty list (covers users.py line ~30)
        # storage is empty by default in setUp
        r = self.client.get('/get_users')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json(), [])

    def test_create_user_profile_insert_failure_rolls_back(self):
        # reload app with simulate_insert_failure True
        users_module, app, storage = load_app_with_fake({}, simulate_insert_failure=True)
        client = app.test_client()
        payload = {'email': 'x@b.com', 'username': 'u1', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = client.post('/create_user', json=payload)
        # should return 500 and auth user should be deleted / no auth_users left
        self.assertEqual(r.status_code, 500)
        self.assertEqual(storage.get('auth_users', []), [])

    def test_create_user_auth_failure(self):
        # simulate auth create throwing already registered
        # preload auth to cause create_user to raise
        self.storage['auth_users'] = [{'id':'UID-1','email':'y@b.com'}]
        payload = {'email': 'y@b.com', 'username': 'u2', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 409)

    def test_create_user_auth_create_registered_branch(self):
        # Ensure list_users returns empty so earlier duplicate check doesn't trigger
        self.storage['auth_users'] = []
        # Monkeypatch create_user to raise an "already registered" style error to hit the specific branch
        def raise_registered(payload):
            raise RuntimeError('User has already registered')

        self.users_module.supabase.auth.admin.create_user = raise_registered
        payload = {'email': 'reg@b.com', 'username': 'reguser', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 409)
        self.assertIn('Email already registered', r.get_json().get('error', ''))

    def test_get_users_server_error(self):
        # make table.execute raise to cover exception branch in get_users
        class BoomTable:
            def select(self, *a, **k):
                return self

            def execute(self):
                raise RuntimeError('boom')

        self.users_module.supabase.table = lambda name: BoomTable()
        r = self.client.get('/get_users')
        self.assertEqual(r.status_code, 500)
        self.assertIn('error', r.get_json())

    def test_get_user_server_error(self):
        # make table.execute raise to cover exception branch in get_user
        class BoomTable:
            def select(self, *a, **k):
                return self

            def eq(self, *a, **k):
                return self

            def execute(self):
                raise RuntimeError('boom')

        self.users_module.supabase.table = lambda name: BoomTable()
        r = self.client.get('/get_user/ANY')
        self.assertEqual(r.status_code, 500)
        self.assertIn('error', r.get_json())

    def test_get_all_users_server_error(self):
        # make table.execute raise to cover exception branch in get_all_users
        class BoomTable:
            def select(self, *a, **k):
                return self

            def execute(self):
                raise RuntimeError('boom')

        self.users_module.supabase.table = lambda name: BoomTable()
        r = self.client.get('/get_all_users')
        self.assertEqual(r.status_code, 500)
        self.assertIn('error', r.get_json())

    def test_create_user_list_users_failure(self):
        # simulate list_users raising
        def boom_list():
            raise RuntimeError('boom')

        self.users_module.supabase.auth.admin.list_users = boom_list
        payload = {'email': 'z@b.com', 'username': 'u3', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 500)
        self.assertIn('Failed to check email', r.get_json().get('error', ''))

    def test_create_user_auth_create_failure_generic(self):
        # simulate auth.create_user raising a non-registered error
        def boom_create(payload):
            raise RuntimeError('boom')

        self.users_module.supabase.auth.admin.create_user = boom_create
        payload = {'email': 'z2@b.com', 'username': 'u4', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = self.client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 500)
        self.assertIn('Failed to create auth user', r.get_json().get('error', ''))

    def test_get_all_users_with_data(self):
        # populate profiles and ensure API returns them
        self.storage['user_profiles'] = {
            'P1': {'user_id': 'P1', 'username': 'u1', 'role': 'Staff', 'department': 'd', 'team': 't', 'email': 'u1@b.com'},
            'P2': {'user_id': 'P2', 'username': 'u2', 'role': 'HR', 'department': 'd', 'team': 't', 'email': 'u2@b.com'},
        }
        r = self.client.get('/get_all_users')
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertIsInstance(data, list)
        self.assertEqual(len(data), 2)

    def test_create_user_no_json_unexpected_error(self):
        # calling without JSON should cause request.get_json() -> None and raise TypeError inside, caught by outer except
        r = self.client.post('/create_user')
        self.assertEqual(r.status_code, 500)
        self.assertIn('Unexpected error', r.get_json().get('error', ''))

    def test_profile_delete_raises_does_not_crash(self):
        # simulate insert failure and delete_user raising to cover except: pass branch
        users_module, app, storage = load_app_with_fake({}, simulate_insert_failure=True)
        # monkeypatch delete_user to raise
        def boom_delete(uid):
            raise RuntimeError('boom-delete')

        users_module.supabase.auth.admin.delete_user = boom_delete
        client = app.test_client()
        payload = {'email': 'del@b.com', 'username': 'deluser', 'role': 'Staff', 'department': 'd', 'team': 't'}
        r = client.post('/create_user', json=payload)
        self.assertEqual(r.status_code, 500)
        # because delete failed, the auth user should still be present
        self.assertTrue(storage.get('auth_users'))


if __name__ == '__main__':
    unittest.main()
