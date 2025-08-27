import React, { useState } from "react";
import Aircraft from "./Aircraft.js";
import Parameters from "./Parameters.js";
import LuaScripts from "./lua-scripts/index.js";

const secondaryNavigation = [
  { name: "Aircraft" },
  { name: "Parameters" },
  { name: "Lua Scripts" },
];

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

export default function Configure() {
  const [currentTab, setCurrentTab] = useState("Aircraft");

  return (
    <div className="flex flex-col h-full text-white bg-black/5">
      <h1 className="sr-only">Configure Aircraft</h1>

      <header className="flex-shrink-0">
        <nav className="flex overflow-x-auto py-4 border-b border-white/5">
          <ul
            role="list"
            className="flex min-w-full flex-none gap-x-6 px-4 text-sm font-semibold leading-6 text-gray-400 sm:px-6 lg:px-8"
          >
            {secondaryNavigation.map((item) => (
              <li key={item.name}>
                <button
                  onClick={() => setCurrentTab(item.name)}
                  className={classNames(
                    "hover:text-white",
                    currentTab === item.name ? "text-rf-orange" : ""
                  )}
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 flex flex-col">
        {currentTab === "Aircraft" && (
          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="max-w-4xl p-4 sm:px-6 lg:px-8">
              <Aircraft />
            </div>
          </div>
        )}

        {currentTab === "Parameters" && (
          <div className="flex-1 min-h-0 flex flex-col">
            <Parameters />
          </div>
        )}

        {currentTab === "Lua Scripts" && (
          <div className="flex-1 min-h-0 flex flex-col">
            <LuaScripts />
          </div>
        )}
      </div>
    </div>
  );
}
