import { useState } from "react";
import { useSelector } from "react-redux";
import ViewValues from "./views/ViewValues.js";
import ViewBitmask from "./views/ViewBitmask.js";
import EditParameterDialog from "./dialogs/EditParameterDialog.js";

export default function ParameterTable({ parameters, fileId }) {
  const { parameters: parametersMetadata } = useSelector(
    (state) => state.rapidFlightMetadata
  );

  const [visibleValues, setVisibleValues] = useState(null);
  const [visibleBitmask, setVisibleBitmask] = useState(null);
  const [editParameterDialogData, setEditParameterDialogData] = useState({
    parameter: null,
    parameterMetadata: null,
    show: false,
  });

  const handleViewValues = (parameterName) => {
    setVisibleValues(visibleValues === parameterName ? null : parameterName);
  };

  const handleViewBitmask = (parameterName) => {
    setVisibleBitmask(visibleBitmask === parameterName ? null : parameterName);
  };

  return (
    <>
      <div className="overflow-auto h-full">
        <table className="min-w-full divide-y divide-white/5">
          <thead className="bg-[#101725] sticky top-0 z-10">
            <tr>
              <th
                scope="col"
                className="px-4 py-2 sm:px-6 sm:py-4 lg:px-8 text-left text-sm font-semibold text-white"
              >
                Name
              </th>
              <th
                scope="col"
                className="px-3 py-2 text-left text-sm font-semibold text-white"
              >
                Value
              </th>
              <th
                scope="col"
                className="px-3 py-2 text-left text-sm font-semibold text-white"
              >
                Default
              </th>
              <th
                scope="col"
                className="px-3 py-2 text-left text-sm font-semibold text-white"
              >
                Units
              </th>
              <th
                scope="col"
                className="px-3 py-2 text-left text-sm font-semibold text-white"
              >
                Options
              </th>
              <th
                scope="col"
                className="px-3 py-2 text-left text-sm font-semibold text-white"
              >
                Description
              </th>
              <th
                scope="col"
                className="px-3 py-2 text-left text-sm font-semibold text-white"
              >
                <span className="sr-only">Edit</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700">
            {Object.keys(parametersMetadata).length > 0 &&
              parameters.map((parameter, index) => {
                const values = parametersMetadata[parameter.name]?.values;
                const bitmask = parametersMetadata[parameter.name]?.bitmask;
                return (
                  !parameter.ignore && (
                    <tr key={index}>
                      <td className="whitespace-nowrap px-4 py-2 sm:px-6 sm:py-4 lg:px-8 text-sm font-medium text-white">
                        {parameter.name}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 text-sm text-white ${
                          parameter.isEdited ? "bg-red-600/40" : ""
                        }`}
                      >
                        {parameter.type.includes("REAL")
                          ? parseFloat(
                              parseFloat(parameter.value).toFixed(3)
                            )
                          : parameter.value}
                      </td>
                      <td className="whitespace-nowrap py-2 px-3 text-sm text-gray-500">
                        {parameter.defaultValue ?? ""}
                      </td>
                      <td className="whitespace-nowrap py-2 px-3 text-sm text-gray-500">
                        {parametersMetadata[parameter.name]?.units || ""}
                      </td>
                      <td className="relative py-2 px-3 text-sm text-gray-500">
                        {parametersMetadata[parameter.name]?.range ? (
                          <span className="whitespace-nowrap">
                            <div>
                              Min:{" "}
                              {parametersMetadata[parameter.name]?.range.min}
                            </div>
                            <div>
                              Max:{" "}
                              {parametersMetadata[parameter.name]?.range.max}
                            </div>
                          </span>
                        ) : values ? (
                          <div className="relative">
                            <button
                              onClick={() => handleViewValues(parameter.name)}
                              className="text-rf-orange hover:text-rf-orange-hover"
                            >
                              View Values
                            </button>
                            {visibleValues === parameter.name && (
                              <ViewValues values={values} />
                            )}
                          </div>
                        ) : bitmask ? (
                          <div className="relative">
                            <button
                              onClick={() => handleViewBitmask(parameter.name)}
                              className="text-rf-orange hover:text-rf-orange-hover"
                            >
                              View Bitmask
                            </button>
                            {visibleBitmask === parameter.name && (
                              <ViewBitmask
                                value={parameter.value}
                                bitmask={bitmask}
                              />
                            )}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-normal break-words py-2 px-3 text-sm text-gray-500">
                        {parametersMetadata[parameter.name]?.documentation ||
                          ""}
                      </td>
                      <td className="relative whitespace-nowrap py-4 px-6 text-right text-sm font-medium">
                        <button
                          onClick={() =>
                            setEditParameterDialogData({
                              parameter,
                              parameterMetadata:
                                parametersMetadata[parameter.name] || {},
                              show: true,
                            })
                          }
                          disabled={
                            parametersMetadata[parameter.name]?.readonly
                          }
                          className="text-rf-orange hover:text-rf-orange-hover hover:cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  )
                );
              })}
          </tbody>
        </table>
      </div>

      <EditParameterDialog
        fileId={fileId}
        parameter={editParameterDialogData.parameter}
        parameterMetadata={editParameterDialogData.parameterMetadata}
        show={editParameterDialogData.show}
        handleClose={() =>
          setEditParameterDialogData({
            parameter: null,
            parameterMetadata: null,
            show: false,
          })
        }
      />
    </>
  );
}
