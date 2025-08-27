import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { TbFolderUp } from "react-icons/tb";
import {
  uploadAutopilotFirmware,
  uploadLuaScripts,
} from "../../services/autopilot-thunks.js";

export default function DragDropSelect({ closeDialog }) {
  const dispatch = useDispatch();

  const [isDragOverBox, setIsDragOverBox] = useState(false);

  const handleDragEnter = (e) => {
    e.preventDefault();
    setIsDragOverBox(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    console.log(e.currentTarget);
    console.log(e.relatedTarget);
    // Ensure the drag is actually leaving the box, not just entering a child element
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragOverBox(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOverBox(false);
    console.log(e);
    const pkg = e.dataTransfer.files[0];
    const pkgPath = pkg.path;
    const pkgName = pkgPath.split("/").pop().toLowerCase();
    if (pkgName.includes("ardupilot")) {
      dispatch(
        uploadAutopilotFirmware({
          pkgPath,
        })
      );
    } else if (pkgName.includes("lua")) {
      dispatch(
        uploadLuaScripts({
          pkgPath,
        })
      );
    }
    if (closeDialog) closeDialog();
  };

  const handleSelect = async () => {
    const pkgPath = await window.electronAPI.openDirectoryDialog();
    const pkgName = pkgPath?.split("/").pop().toLowerCase();
    if (pkgName?.includes("ardupilot")) {
      dispatch(
        uploadAutopilotFirmware({
          pkgPath,
        })
      );
    } else if (pkgName?.includes("lua")) {
      dispatch(
        uploadLuaScripts({
          pkgPath,
        })
      );
    }
    if (closeDialog) closeDialog();
  };

  return (
    <div
      className={`flex flex-col items-center justify-center border-2 border-dashed p-24 w-full max-w-4xl text-center mx-auto rounded-lg ${
        isDragOverBox ? "border-rf-orange" : "border-gray-400"
      }`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <TbFolderUp className="h-12 w-12 text-rf-orange" />
      <p className="text-lg mt-2 font-semibold text-gray-400">
        {`Drag and drop or select folder`}
      </p>
      <button
        type="button"
        className="rounded-md bg-rf-orange mt-3 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rf-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rf-orange"
        onClick={handleSelect}
      >
        Select Folder
      </button>
    </div>
  );
}
