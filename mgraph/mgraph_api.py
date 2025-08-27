import os
import requests
import json


class GraphApi:
    def __init__(self, client_id, client_secret):
        self.client_id = client_id
        self.client_secret = client_secret

    def get_access_token(self):
        url = "https://login.microsoftonline.com/e4d0c4fa-aacb-4e06-9f0f-17e3b6babb05/oauth2/v2.0/token"
        payload = {
            "client_id": self.client_id,
            "scope": "https://graph.microsoft.com/.default",
            "client_secret": self.client_secret,
            "grant_type": "client_credentials",
        }
        headers = {
            "Host": "login.microsoftonline.com",
            "Content-Type": "application/x-www-form-urlencoded",
        }
        response = requests.post(url, data=payload, headers=headers)
        access_token = response.json()["access_token"]
        return access_token

    def get_site_id(self, sitename):
        url = f"https://graph.microsoft.com/v1.0/sites/rapidflight.sharepoint.com:/sites/{sitename}"
        access_token = self.get_access_token()
        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.get(url, headers=headers)
        return response.json()["id"]

    def get_drives(self, sitename):
        site_id = self.get_site_id(sitename)
        url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives"
        access_token = self.get_access_token()
        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.get(url, headers=headers)
        return response.json()

    def get_file_content(self, sitename, drive_name, folder_name, filename):
        try:
            site_id = self.get_site_id(sitename)
            drive_id = self.get_drive_id(sitename, drive_name)
            # b!ZopALHdb4UegDT3Ict9GT4HGvYBGfEBGqASlAsTjeVWb15ffEv2eS4zGOhwu-gYi
            url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/root:/{folder_name}:/children"
            access_token = self.get_access_token()
            headers = {"Authorization": f"Bearer {access_token}"}
            response = requests.get(url, headers=headers)
            files = response.json()["value"]
            for file in files:
                # print(file)
                if file["name"] == filename:
                    # print(filename)
                    file_url = file["@microsoft.graph.downloadUrl"]
                    file_response = requests.get(file_url)
                    return file_response.content.decode("utf-8")
        except:
            return

    def get_drive_id(self, sitename, drive_name):
        drives = self.get_drives(sitename)
        for drive in drives["value"]:
            if drive["name"] == drive_name:
                # print(drive['id'])
                return drive["id"]

    def get_folder_id(self, sitename, drive_name, folder_path):
        site_id = self.get_site_id(sitename)
        drive_id = self.get_drive_id(sitename, drive_name)
        url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/root:/{folder_path}"
        access_token = self.get_access_token()
        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.get(url, headers=headers)
        # print(response.content)
        return response.json().get("id")

    def get_folders(self, sitename, drive_name):
        site_id = self.get_site_id(sitename)
        drive_id = self.get_drive_id(sitename, drive_name)
        url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/root/children"
        access_token = self.get_access_token()
        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.get(url, headers=headers)
        print("\n\n\n")
        print(json.dumps(response.json(), indent=4))
        print("\n\n\n")
        items = response.json().get("value", [])

        folders = [item["name"] for item in items if "folder" in item]
        return folders

    def create_folder(self, sitename, drive_name, folder_name, parent_folder_path=None):
        site_id = self.get_site_id(sitename)
        drive_id = self.get_drive_id(sitename, drive_name)

        if parent_folder_path:
            parent_folder_id = self.get_folder_id(
                sitename, drive_name, parent_folder_path
            )
            url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/items/{parent_folder_id}/children"
        else:
            url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/root/children"

        access_token = self.get_access_token()
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        folder_data = {
            "name": folder_name,
            "folder": {},
            "@microsoft.graph.conflictBehavior": "rename",
        }

        response = requests.post(url, headers=headers, json=folder_data)
        if response.status_code == 201:
            print("Folder Created Successfully")
            return response.json()["id"]
        else:
            print(response.content)
            return None

    def upload_file(
        self, sitename, drive_name, folder_path, filename, file_contents, content_type
    ):
        site_id = self.get_site_id(sitename)
        drive_id = self.get_drive_id(sitename, drive_name)
        folder_name = os.path.basename(folder_path)
        if "\\" in folder_path:
            folder_path = folder_path.replace("\\", "/")
        path_components = folder_path.split("/")
        parent_folder_path = None
        if len(path_components) > 1:
            parent_folder_path = "/".join(path_components[:-1])
        folder_id = self.get_folder_id(
            sitename, drive_name, folder_path
        ) or self.create_folder(sitename, drive_name, folder_name, parent_folder_path)

        if (
            self.get_file_content(sitename, drive_name, folder_path, filename)
            is not None
        ):
            print("File already exists")
            return False

        url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/items/{folder_id}:/{filename}:/content"
        access_token = self.get_access_token()
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": content_type,
        }
        response = requests.put(url, headers=headers, data=file_contents)

        if response.status_code == 201:
            print(f"{filename} Uploaded Successfully")
            return True
        else:
            print(response.content)
            return False

    def upload_large_file(self, sitename, drive_name, folder_path, filename):
        site_id = self.get_site_id(sitename)
        drive_id = self.get_drive_id(sitename, drive_name)
        folder_name = os.path.basename(folder_path)
        if "\\" in folder_path:
            folder_path = folder_path.replace("\\", "/")
        path_components = folder_path.split("/")
        parent_folder_path = None
        if len(path_components) > 1:
            parent_folder_path = "/".join(path_components[:-1])
        folder_id = self.get_folder_id(
            sitename, drive_name, folder_path
        ) or self.create_folder(sitename, drive_name, folder_name, parent_folder_path)

        url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drives/{drive_id}/items/{folder_id}:/{filename}:/createUploadSession"
        headers = {
            "Authorization": f"Bearer {self.get_access_token()}",
            "Content-Type": "application/json",
        }
        response = requests.post(url, headers=headers)
        if response.status_code != 200:
            print("Failed to create an upload session")
            return False
        upload_url = response.json()["uploadUrl"]

        chunk_size = 1024 * 1024 * 4  # 4MB
        file_size = os.path.getsize(filename)
        with open(filename, "rb") as file:
            for i in range(0, file_size, chunk_size):
                chunk = file.read(chunk_size)
                headers = {
                    "Authorization": f"Bearer {self.get_access_token()}",
                    "Content-Length": str(len(chunk)),
                    "Content-Range": f"bytes {i}-{i+len(chunk)-1}/{file_size}",
                }
                response = requests.put(upload_url, headers=headers, data=chunk)
                if response.status_code not in [200, 201, 202]:
                    print("Failed to upload chunk")
                    return False

        if response.status_code in [200, 201]:
            print(f"{filename} Uploaded Successfully")
            return True
        else:
            print(response.content)
            return False
