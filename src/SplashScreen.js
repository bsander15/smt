import React from "react";
import { ReactComponent as RfLogo } from "./assets/rf-logo.svg";
import { lineWobble } from "ldrs";
lineWobble.register();

function SplashScreen() {
  return (
    <div
      className="flex items-center justify-center w-screen h-screen 
                 bg-gradient-to-r from-[#111827] via-[#1b202c] to-[#111827]
                 animate-subtle-gradient"
      style={{ backgroundSize: "200% 200%" }}
    >
      <div className="text-center animate-fade-in">
        {/* Logo with a subtle glow effect */}
        <RfLogo className="w-48 h-48 mx-auto" />
        <l-line-wobble
          size="200"
          stroke="5"
          bg-opacity="0.1"
          speed="1.75"
          color="#ff4f00"
        ></l-line-wobble>
      </div>
    </div>
  );
}

export default SplashScreen;
