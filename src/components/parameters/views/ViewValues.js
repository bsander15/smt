import React from "react";

export default function ViewValues({ values }) {
  return (
    <div className="absolute left-0 mt-2 p-2 bg-gray-800 text-white border border-gray-600 shadow-lg rounded z-10 max-h-64 overflow-auto">
      {values.map(({value, description}, index) => {
        return (
          <div key={index} className="text-gray-200 whitespace-nowrap">
            <strong>{value}</strong>: {description}
          </div>
        );
      })}
    </div>
  );
}
