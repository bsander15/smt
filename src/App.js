import { Fragment, useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Dialog, Transition } from "@headlessui/react";
import {
  Bars3Icon,
  XMarkIcon,
  CpuChipIcon as CpuChipIconOutline,
  DocumentTextIcon as DocumentTextIconOutline,
  Cog6ToothIcon as Cog6ToothIconOutline,
  ClipboardDocumentCheckIcon as ClipboardDocumentCheckIconOutline,
} from "@heroicons/react/24/outline";
import {
  CpuChipIcon as CpuChipIconSolid,
  Cog6ToothIcon as Cog6ToothIconSolid,
  ClipboardDocumentCheckIcon as ClipboardDocumentCheckIconSolid,
  DocumentTextIcon as DocumentTextIconSolid,
} from "@heroicons/react/24/solid";
import RfLogo from "./assets/rf-logo.svg";
import Home from "./components/home/index.js";
import ErrorDialog from "./components/ErrorDialog.js";
import { syncParameterRepo } from "./services/parameters-thunks.js";
import { getRapidFlightMetadata } from "./services/rapidflight-metadata-thunks.js";
import NotificationContainer from "./components/notifications/NotificationContainer.js";
import WarningDialog from "./components/WarningDialog.js";
import AppUpdateDialog from "./components/AppUpdateDialog.js";
import SplashScreen from "./SplashScreen.js";

const navigation = [
  {
    name: "Firmware",
    iconUnselected: CpuChipIconOutline,
    iconSelected: CpuChipIconSolid,
    current: true,
  },
  {
    name: "Parameter Files",
    iconUnselected: DocumentTextIconOutline,
    iconSelected: DocumentTextIconSolid,
    current: false,
  },
  {
    name: "Configure",
    iconUnselected: Cog6ToothIconOutline,
    iconSelected: Cog6ToothIconSolid,
    current: false,
  },
  {
    name: "ATP",
    iconUnselected: ClipboardDocumentCheckIconOutline,
    iconSelected: ClipboardDocumentCheckIconSolid,
    current: false,
  },
];

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

export default function App() {
  const {
    type: aircraftType,
    config: aircraftConfig,
    connected: aircraftConnected,
  } = useSelector((state) => state.aircraft);
  const { gitlabToken, platforms, parameters, modules } = useSelector(
    (state) => state.rapidFlightMetadata
  );

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState("Firmware");

  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(getRapidFlightMetadata());
  }, []);

  useEffect(() => {
    if (gitlabToken) dispatch(syncParameterRepo({ authToken: gitlabToken }));
  }, [gitlabToken]);

  useEffect(() => {
    setCurrentTab("Firmware");
  }, [aircraftConnected])

  if (
    !gitlabToken ||
    platforms.length === 0 ||
    Object.keys(parameters).length === 0 ||
    modules.length === 0
  ) {
    return <SplashScreen />;
  }

  return (
    <>
      <div className="flex flex-col h-screen overflow-y-hidden">
        <Transition.Root show={sidebarOpen} as={Fragment}>
          <Dialog
            as="div"
            className="relative z-50 lg:hidden"
            onClose={setSidebarOpen}
          >
            <Transition.Child
              as={Fragment}
              enter="transition-opacity ease-linear duration-300"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="transition-opacity ease-linear duration-300"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <div className="fixed inset-0 bg-gray-900/80" />
            </Transition.Child>

            <div className="fixed inset-0 flex">
              <Transition.Child
                as={Fragment}
                enter="transition ease-in-out duration-300 transform"
                enterFrom="-translate-x-full"
                enterTo="translate-x-0"
                leave="transition ease-in-out duration-300 transform"
                leaveFrom="translate-x-0"
                leaveTo="-translate-x-full"
              >
                <Dialog.Panel className="relative mr-16 flex w-full max-w-xs flex-1">
                  <Transition.Child
                    as={Fragment}
                    enter="ease-in-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in-out duration-300"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                  >
                    <div className="absolute left-full top-0 flex w-16 justify-center pt-5">
                      <button
                        type="button"
                        className="-m-2.5 p-2.5"
                        onClick={() => setSidebarOpen(false)}
                      >
                        <span className="sr-only">Close sidebar</span>
                        <XMarkIcon
                          className="h-6 w-6 text-white"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </Transition.Child>
                  {/* Sidebar component */}
                  <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-[#101725] px-6 pb-2">
                    <div className="flex h-16 shrink-0 items-center">
                      <img
                        className="h-8 w-auto"
                        src={RfLogo}
                        alt="Your Company"
                      />
                    </div>
                    <nav className="flex flex-1 flex-col">
                      <ul className="flex flex-1 flex-col gap-y-7">
                        <li>
                          <ul className="-mx-2 space-y-1">
                            {navigation.map((item) => {
                                                      if (
                          !aircraftConnected &&
                          (item.name === "Configure" || item.name === "ATP")
                        ) {
                          return null;
                        }
                              return (
                                <li key={item.name}>
                                  <div
                                    className={classNames(
                                      item.name === currentTab
                                        ? "bg-gray-800 text-rf-orange"
                                        : "text-gray-400 hover:text-white hover:bg-gray-800",
                                      "group flex gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold hover:cursor-pointer"
                                    )}
                                    onClick={() => setCurrentTab(item.name)}
                                  >
                                    {item.name === currentTab ? (
                                      <item.iconSelected
                                        className={classNames(
                                          "text-rf-orange h-6 w-6 shrink-0"
                                        )}
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <item.iconUnselected
                                        className={classNames(
                                          "text-gray-400 group-hover:text-white h-6 w-6 shrink-0"
                                        )}
                                        aria-hidden="true"
                                      />
                                    )}
                                    {item.name}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </li>
                      </ul>
                    </nav>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </Dialog>
        </Transition.Root>

        {/* Static sidebar for desktop */}
        {aircraftType && aircraftConfig && (
          <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col bg-[#101725]">
            <div className="flex grow flex-col gap-y-5 overflow-y-auto px-6 ring-1 ring-white/5">
              <div className="flex h-16 shrink-0 items-center">
                <img className="h-8 w-auto" src={RfLogo} alt="Your Company" />
              </div>
              <nav className="flex flex-1 flex-col">
                <ul className="flex flex-1 flex-col gap-y-7">
                  <li>
                    <ul className="-mx-2 space-y-1">
                      {navigation.map((item) => {
                        if (!aircraftConnected && (item.name === "Configure" || item.name === "ATP")) {
                          return null;
                        }
                        return (
                          <li key={item.name}>
                            <div
                              className={classNames(
                                item.name === currentTab
                                  ? "bg-gray-800 text-rf-orange"
                                  : "text-gray-400 hover:text-white hover:bg-gray-800",
                                "group flex gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold hover:cursor-pointer"
                              )}
                              onClick={() => setCurrentTab(item.name)}
                            >
                              {item.name === currentTab ? (
                                <item.iconSelected
                                  className={classNames(
                                    "text-rf-orange h-6 w-6 shrink-0"
                                  )}
                                  aria-hidden="true"
                                />
                              ) : (
                                <item.iconUnselected
                                  className={classNames(
                                    "text-gray-400 group-hover:text-white h-6 w-6 shrink-0"
                                  )}
                                  aria-hidden="true"
                                />
                              )}
                              {item.name}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                </ul>
              </nav>
            </div>
          </div>
        )}

        {/* Top bar */}
        {aircraftType && aircraftConfig && (
          <div className="sticky top-0 z-40 flex items-center gap-x-6 px-4 py-4 sm:px-6 h-[10%] lg:hidden bg-[#101725]">
            <button
              type="button"
              className="-m-2.5 p-2.5 text-gray-700 lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <span className="sr-only">Open sidebar</span>
              <Bars3Icon
                className="h-6 w-6 text-rf-orange"
                aria-hidden="true"
              />
            </button>
            {/* <div className="flex-1 text-sm font-semibold leading-6 text-gray-900">
            Dashboard
          </div> */}
            {/* <a href="#">
            <span className="sr-only">Your profile</span>
            <img
              className="h-8 w-8 rounded-full bg-gray-50"
              src="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80"
              alt=""
            />
          </a> */}
          </div>
        )}

        <main className={`${aircraftType && aircraftConfig ? "lg:pl-72" : ""} h-full`}>
          <Home currentTab={currentTab} />
        </main>
      </div>
      <ErrorDialog />
      <WarningDialog />
      <AppUpdateDialog />
      <NotificationContainer />
    </>
  );
}
