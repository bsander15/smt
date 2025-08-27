// LuaScriptDisplay.js

import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Light as SyntaxHighlighter } from "react-syntax-highlighter";
import lua from "react-syntax-highlighter/dist/esm/languages/hljs/lua.js";
import { dracula } from "react-syntax-highlighter/dist/esm/styles/hljs/index.js";
import { grid } from "ldrs";
import { setError } from "../../../reducers/parameters-reducer.js";
grid.register();

SyntaxHighlighter.registerLanguage("lua", lua);

export default function LuaScriptDisplay({ scriptId }) {
  const { luaScriptsOnboard } = useSelector((state) => state.autopilot);

  const dispatch = useDispatch();
  const [scriptName, setScriptName] = useState("");
  const [scriptContent, setScriptContent] = useState("");
  const [loading, setLoading] = useState(true);


  useEffect(() => {
    const label =
      luaScriptsOnboard.find((script) => script.id === scriptId)?.label ||
      scriptId;
    setScriptName(label);
    const loadScript = async () => {
      setLoading(true);
      try {
        const content = await window.electronAPI.downloadAutopilotFiles([
          `/APM/scripts/${label}`,
        ]);
        setScriptContent(content);
      } catch (error) {
        window.electronAPI.logError(error.stack);
        dispatch(setError(error.message));
      } finally {
        setLoading(false);
      }
    };
    loadScript();
  }, [dispatch, scriptId, luaScriptsOnboard]);

  return (
    <div className="p-4 md:pl-6 h-full flex flex-col min-h-0">
      <div className="flex flex-col h-full min-h-0">

        {/* Header with Delete Button */}
        <div className="flex-shrink-0 flex items-center mb-4">
          <h3 className="text-xl font-semibold leading-7 text-white">
            {scriptName}
          </h3>
        </div>

        {/* Script Content */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <l-grid size="60" speed="1.5" color="#ff4f00"></l-grid>
          </div>
        ) : (
          <div className="flex-1 overflow-auto min-h-0">
            <div className="bg-gray-800 p-4 rounded-md min-w-full">
              <SyntaxHighlighter
                language="lua"
                style={dracula}
                customStyle={{
                  background: "transparent",
                  padding: 0,
                  margin: 0,
                }}
                wrapLongLines={true}
              >
                {scriptContent}
              </SyntaxHighlighter>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
