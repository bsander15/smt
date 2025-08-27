import "dotenv/config";
import { simpleGit } from "simple-git";
import fs from "fs";
import path from "path";
const git = simpleGit();

export async function checkout(repoPath, branch) {
  await git.cwd(repoPath);
  await git.checkout(branch);
}

export async function pull(repoPath) {
    await git.cwd(repoPath);
    await git.checkout("main");
    await git.pull("origin", "main");
}

export async function push(repoPath, branch = "main") {
    await git.cwd(repoPath);
    await git.checkout(branch);
    
    if (branch === "main") {
      await git.push();
    } else {
      await git.push(["-u", "origin", branch]);
    }
}

export async function clone(remoteUrl) {
  await git.clone(remoteUrl);
}

export async function commitChanges(repoPath, commitMessage, branch = "main") {
  await git.cwd(repoPath);
  await git.checkout(branch);

  await git.addConfig("user.name", "rfdevops");
  await git.addConfig("user.email", "s2@rapidflight.aero");

  await git.add(".");
  await git.commit(commitMessage);
}

export async function createBranch(repoPath, branchName) {
  await git.cwd(repoPath);
  await git.checkout("main");
  await git.checkoutLocalBranch(branchName);
}

export async function deleteBranch(repoPath, branchName) {
  await git.cwd(repoPath);
  await git.checkout("main");
  await git.deleteLocalBranch(branchName, true);
}

export async function deleteLastCommit(repoPath, branch = "main") {
  await git.cwd(repoPath);
  await git.checkout(branch);
  await git.reset(["--hard", "HEAD~1"]);
}

export async function confirmInternalInstance(repoPath, remoteUrl) {
  let remote = "";

  try {
    // Try to read the current remote of the existing repo (if any)
    await git.cwd(repoPath);
    remote = await git.remote(["get-url", "origin"]);
  } catch (err) {
    // The folder might not exist or might not be a git repo – that's OK,
    // we'll simply clone a fresh copy below.
    console.warn(
      "confirmInternalInstance: unable to read current remote – fresh clone will be performed:",
      err?.message
    );
  }

  if (!remote.includes("gitlab.rapidflight.aero")) {
    // 1. Remove the old directory (if it exists)
    await fs.promises.rm(repoPath, { recursive: true, force: true });

    // 2. Move the git cwd to a *valid* directory (the parent of repoPath)
    const parentDir = path.dirname(repoPath);
    await git.cwd(parentDir);

    // 3. Clone the repository
    await clone(remoteUrl);
  }
}
