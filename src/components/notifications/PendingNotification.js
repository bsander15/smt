// AircraftMetadataSaved.js
import { Fragment } from "react";
import { Transition } from "@headlessui/react";
import { metronome } from "ldrs";
metronome.register();

export default function PendingNotification({ title, show }) {

  return (
    <Transition
      show={show}
      as={Fragment}
      enter="transform ease-out duration-300 transition"
      enterFrom="translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
      enterTo="translate-y-0 opacity-100 sm:translate-x-0"
      leave="transition ease-in duration-200"
      leaveFrom="opacity-100"
      leaveTo="opacity-0"
    >
      <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-lg bg-gray-800 shadow-lg ring-1 ring-black ring-opacity-5">
        <div className="p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <l-metronome size="20" speed="1.5" color="#ff4f00" />
            </div>
            <div className="ml-3 w-0 flex-1 pt-0.5">
              <p className="text-sm font-medium text-gray-200">
                {title}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  );
}
