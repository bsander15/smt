import { useSelector, useDispatch } from "react-redux";
import { connect, disconnect } from "../../services/aircraft-thunks.js";
import { PiAirplaneTilt, PiAirplaneTiltFill } from "react-icons/pi";
import { newtonsCradle, helix, ping } from "ldrs";
import { resetAircraftState } from "../../reducers/aircraft-reducer.js";
import { resetAutopilotState } from "../../reducers/autopilot-reducer.js";
import { resetParametersState } from "../../reducers/parameters-reducer.js";
import { resetPackagesState } from "../../reducers/packages-reducer.js";
newtonsCradle.register();
helix.register();
ping.register();

export default function ConnectionButton({ handleError }) {
  const { connected: aircraftConnected, loading } = useSelector(
    (state) => state.aircraft
  );
  const { rebooting: rebootingAutopilot } = useSelector((state) => state.autopilot);

  const dispatch = useDispatch();

  const handleClick = () => {
    try {
      if (aircraftConnected) {
        dispatch(disconnect());
        dispatch(resetAircraftState());
        dispatch(resetAutopilotState());
        dispatch(resetParametersState());
        dispatch(resetPackagesState());
      } else {
        console.log("connecting to aircraft");
        dispatch(connect());
      }
    } catch (error) {
      handleError(error);
    }
  };

  if (loading && !rebootingAutopilot) {
    return <l-ping size="45" speed="2.5" color="#ff4f00"></l-ping>;
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={`inline-flex justify-center items-center gap-x-2 rounded-md border h-10 w-40 py-2.5 text-md font-semibold shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 transition-all duration-200 ${
        aircraftConnected || rebootingAutopilot
          ? "border-green-500/40 bg-green-500/5 text-green-400 hover:text-green-300 hover:border-green-400/60 hover:bg-green-500/10 focus-visible:outline-green-500"
          : "border-red-500/40 bg-red-500/5 text-red-400 hover:text-red-300 hover:border-red-400/60 hover:bg-red-500/10 focus-visible:outline-red-500"
      } ${!loading ? "disabled:opacity-50" : ""}`}
    >
      {aircraftConnected || rebootingAutopilot ? (
        <>
          <PiAirplaneTiltFill className="h-6 w-6" aria-hidden="true" />
          Disconnect
        </>
      ) : (
        <>
          <PiAirplaneTilt className="h-6 w-6" aria-hidden="true" />
          Connect
        </>
      )}
    </button>
  );
}
