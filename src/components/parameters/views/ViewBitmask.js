export default function ViewBitmask({ value, bitmask }) {

  return (
    <div className="absolute left-0 mt-2 p-2 bg-gray-800 text-white border border-gray-600 shadow-lg rounded z-10 max-h-64 overflow-auto">
      {bitmask.map(({ bitPosition, description }, index) => (
        <div key={index} className="flex items-center mb-1">
          <input
            type="checkbox"
            checked={ (value & (1 << bitPosition)) !== 0}
            readOnly
            className="form-checkbox h-4 w-4 text-blue-600 border-gray-300 rounded mr-2"
          />
          <label className="text-gray-200 whitespace-nowrap">
            <strong>{bitPosition}</strong>: {description}
          </label>
        </div>
      ))}
    </div>
  );
}
