import { MAV_PARAM_TYPE_NAMES } from "../ParameterProtocolManager.js";

export function unpackParamPck(data) {
  console.log("unpack data", data);
  let offset = 0;

  const MAGIC = 0x671b;
  const MAGIC_WITH_DEFAULTS = 0x671c;

  const PARAM_TYPE_MAP = {
    1: { length: 1, readFunc: "readInt8" },
    2: { length: 2, readFunc: "readInt16LE" },
    3: { length: 4, readFunc: "readInt32LE" },
    4: { length: 4, readFunc: "readFloatLE" },
    // Add other types if necessary
  };

  // Read magic
  const magic = data.readUInt16LE(offset);
  offset += 2;

  if (magic !== MAGIC && magic !== MAGIC_WITH_DEFAULTS) {
    throw new Error("Invalid magic number in param.pck file");
  }

  const withDefaults = magic === MAGIC_WITH_DEFAULTS;

  // Read num_params and total_params
  const numParams = data.readUInt16LE(offset);
  offset += 2;
  const totalParams = data.readUInt16LE(offset);
  offset += 2;

  console.log(
    `Magic: ${magic.toString(
      16
    )}, Num Params: ${numParams}, Total Params: ${totalParams}`
  );

  const parameters = [];
  let lastParamName = "";

  while (offset < data.length) {
    // Skip pad bytes (zero bytes)
    while (offset < data.length && data[offset] === 0) {
      offset++;
    }

    if (offset >= data.length) {
      break;
    }

    // Read ptype and flags
    let ptypeAndFlags = data[offset++];
    const ptype = ptypeAndFlags & 0x0f; // Lower 4 bits
    const flags = (ptypeAndFlags >> 4) & 0x0f; // Higher 4 bits

    // Read plen (common_len and name_len)
    let plen = data[offset++];
    const nameLen = ((plen >> 4) & 0x0f) + 1; // Name length is stored as (name_len - 1)
    const commonLen = plen & 0x0f; // Lower 4 bits

    // Validate ptype
    if (!PARAM_TYPE_MAP.hasOwnProperty(ptype)) {
      throw new Error(`Unknown parameter type: ${ptype} at offset ${offset}`);
    }

    // Construct parameter name
    const nameBytes = data.slice(offset, offset + nameLen);
    offset += nameLen;
    const nameSuffix = nameBytes.toString("ascii");
    const paramName = lastParamName.substring(0, commonLen) + nameSuffix;
    lastParamName = paramName;

    // Read parameter value
    const typeInfo = PARAM_TYPE_MAP[ptype];
    const value = data[typeInfo.readFunc](offset);
    offset += typeInfo.length;

    // Handle default value if present
    let defaultValue = null;
    if (withDefaults) {
      if ((flags & 1) === 0) {
        // Default value is same as current value
        defaultValue = value;
      } else {
        // Read default value
        defaultValue = data[typeInfo.readFunc](offset);
        offset += typeInfo.length;
      }
    }

    // Store the parameter
    parameters.push({
      name: paramName,
      value: `${value}`,
      type: MAV_PARAM_TYPE_NAMES[ptype],
      defaultValue: `${defaultValue}`,
    });
  }

  // Verify parameter count
  if (parameters.length !== numParams || parameters.length > totalParams) {
    throw new Error(
      `Mismatch in parameter count: expected ${numParams}, got ${parameters.length}`
    );
  }

  return parameters;
}
