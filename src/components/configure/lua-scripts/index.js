// LuaScripts.js

import React, { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RichTreeView } from "@mui/x-tree-view";
import LuaScriptDisplay from "./LuaScriptDisplay.js";
import CustomTreeItem from "./CustomTreeItem.js";
import { deleteLuaScripts } from "../../../services/autopilot-thunks.js";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from "@mui/material";
import { alpha } from "@mui/material/styles/index.js";

export default function LuaScripts() {
  const { connected: aircraftConnected } = useSelector((state) => state.aircraft);
  const { luaScriptsOnboard } = useSelector((state) => state.autopilot);
  const dispatch = useDispatch();

  const [selectedScriptId, setSelectedScriptId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);

  // New state variables for the confirmation modal
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [scriptToDelete, setScriptToDelete] = useState(null);

  // Optional: Reference to the first menu item for focus management
  const firstMenuItemRef = useRef(null);

  // Handle script selection
  const handleItemSelectionToggle = (_, id, isSelected) => {
    if (isSelected) {
      setSelectedScriptId(id);
    }
  };

  // Handle script deletion after confirmation
  const confirmDeleteScript = () => {
    if (scriptToDelete) {
      dispatch(deleteLuaScripts([scriptToDelete]));
      setSelectedScriptId(null);
      setScriptToDelete(null);
      setIsConfirmModalOpen(false);
    }
  };

  // Handle right-click context menu
  const handleContextMenu = (event, nodeId, label) => {
    event.preventDefault();
    setContextMenu(
      contextMenu === null
        ? {
            mouseX: event.clientX - 2,
            mouseY: event.clientY - 4,
            nodeId,
            label,
          }
        : null
    );
  };

  // Handle closing the context menu and resetting deletion state
  const handleCloseContextMenu = () => {
    setContextMenu(null);
    setScriptToDelete(null);
    setIsConfirmModalOpen(false);
  };

  // Focus the first menu item when the confirmation modal opens
  useEffect(() => {
    if (isConfirmModalOpen && firstMenuItemRef.current) {
      firstMenuItemRef.current.focus();
    }
  }, [isConfirmModalOpen]);

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0">
      {/* Tree View */}
      {!aircraftConnected ? (
        <div className="p-6 text-gray-300">No aircraft connected</div>
      ) : (
        <>
          <div className="flex flex-col w-full lg:w-1/5 min-h-0">
            <div className="flex-1 overflow-y-auto p-2 md:pl-4 lg:pl-2">
              <RichTreeView
                items={luaScriptsOnboard}
                slots={{
                  item: (props) => (
                    <CustomTreeItem
                      {...props}
                      onContextMenu={handleContextMenu}
                    />
                  ),
                }}
                onItemSelectionToggle={handleItemSelectionToggle}
              />
            </div>
          </div>

          <div className="flex-1 lg:w-5/6 min-h-0 border-l border-white/5">
            {selectedScriptId ? (
              <LuaScriptDisplay scriptId={selectedScriptId} />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-gray-300">
                  Select a script to view its content
                </p>
              </div>
            )}
          </div>

          {contextMenu !== null && (
            <div
              className="fixed top-0 left-0 w-screen h-screen z-50"
              onClick={handleCloseContextMenu}
            >
              <ul
                className="absolute bg-gray-800 text-white py-1 rounded-md shadow-lg"
                style={{ top: contextMenu.mouseY, left: contextMenu.mouseX }}
                role="menu"
                onClick={(e) => e.stopPropagation()} // Prevents the menu from closing when clicking inside
              >
                <li
                  ref={firstMenuItemRef}
                  className="px-3 py-1 hover:bg-gray-700 cursor-pointer text-sm transition-colors duration-200 focus:outline-none focus:bg-gray-700"
                  onClick={() => {
                    console.log(contextMenu);
                    setIsConfirmModalOpen(true);
                    setScriptToDelete(contextMenu.label);
                    setContextMenu(null);
                  }}
                  role="menuitem"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setIsConfirmModalOpen(true);
                      setScriptToDelete(contextMenu.label);
                      setContextMenu(null);
                    }
                  }}
                >
                  Delete
                </li>
                {/* Add more menu items here if needed */}
              </ul>
            </div>
          )}

          {/* Confirmation Modal */}
          <Dialog
            open={isConfirmModalOpen}
            onClose={() => setIsConfirmModalOpen(false)}
            aria-labelledby="confirm-delete-title"
            aria-describedby="confirm-delete-description"
            PaperProps={{
              sx: {
                backgroundColor: "rgb(31 41 55)", // Tailwind's 'gray-800'
                color: "rgb(229 231 235)", // Tailwind's 'gray-200'
                padding: 2,
              },
            }}
          >
            <DialogTitle id="confirm-delete-title">
              Confirm Deletion
            </DialogTitle>
            <DialogContent>
              <DialogContentText
                id="confirm-delete-description"
                color="text-gray-200"
              >
                Are you sure you want to delete the script "
                <strong>{scriptToDelete}</strong>"?
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => setIsConfirmModalOpen(false)}
                color="primary"
                variant="outlined"
                sx={{
                  color: "#e5e7eb",
                  borderColor: "#e5e7eb",
                  "&:hover": {
                    backgroundColor: alpha("#e5e7eb", 0.1),
                    borderColor: "#e5e7eb",
                  },
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={confirmDeleteScript}
                color="secondary"
                variant="contained"
                sx={{
                  backgroundColor: "#ff4f00", // Custom orange color
                  "&:hover": {
                    backgroundColor: "#e04300",
                  },
                }}
              >
                Delete
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </div>
  );
}
