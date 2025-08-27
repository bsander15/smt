import { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  syncParameterRepo,
  getParameterFiles,
} from "../../services/parameters-thunks.js";
import { RichTreeView } from "@mui/x-tree-view";
import ParameterFileDisplay from "./ParameterFileDisplay.js";
import CustomTreeItem from "../configure/lua-scripts/CustomTreeItem.js";

export default function ParameterFiles() {
  const { type: aircraftType, config: aircraftConfig } = useSelector(
    (state) => state.aircraft
  );

  const { files } = useSelector((state) => state.parameters);
  const { gitlabToken } = useSelector((state) => state.rapidFlightMetadata);
  const dispatch = useDispatch();

  const [selectedFileId, setSelectedFileId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);

  const firstMenuItemRef = useRef(null);

  useEffect(() => {
    if (aircraftType > 0 && aircraftConfig > 0) {
      setSelectedFileId(null);
      dispatch(getParameterFiles());
    }
  }, [dispatch, aircraftType, aircraftConfig]);

  const findItemById = (items, id) => {
    for (const item of items) {
      if (item.id === id) {
        return item;
      }
      if (item.children) {
        const foundItem = findItemById(item.children, id);
        if (foundItem) {
          return foundItem;
        }
      }
    }
    return null;
  };

  const handleItemSelectionToggle = (event, id, isSelected) => {
    if (isSelected) {
      const item = findItemById(files, id);
      if (!item.children) {
        setSelectedFileId(id);
      }
    }
  };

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

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  return (
    <>
      <div className="flex flex-col lg:flex-row flex-grow lg:overflow-hidden h-full bg-[#101725]">
        <div className="flex flex-col w-full lg:w-1/6">
          {/* <header className="flex items-center justify-between sticky top-0 z-10 bg-gray-900 border-l border-b border-white/5 px-2 py-4 sm:py-6 lg:px-3">
          <h3 className="text-xl font-semibold leading-7 text-white">
            {aircraftName} Parameter Files
          </h3>
        </header> */}
          <div
            className="flex-grow overflow-y-auto p-2 md:pl-4 lg:pl-2"
            onContextMenu={handleContextMenu}
          >
            <RichTreeView
              className="text-gray-200"
              items={files}
              // slots={{ endIcon: FaRegFileAlt }}
              slots={{
                item: (props) => <CustomTreeItem {...props} />,
              }}
              onItemSelectionToggle={handleItemSelectionToggle}
            />
          </div>
        </div>
        <div className="flex-grow lg:w-5/6 overflow-hidden">
          <ParameterFileDisplay fileId={selectedFileId} />
        </div>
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
                dispatch(syncParameterRepo({ authToken: gitlabToken }));
                setContextMenu(null);
              }}
              role="menuitem"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  dispatch(syncParameterRepo());
                  setContextMenu(null);
                }
              }}
            >
              Refresh Param Files
            </li>
            {/* Add more menu items here if needed */}
          </ul>
        </div>
      )}
    </>
  );
}
