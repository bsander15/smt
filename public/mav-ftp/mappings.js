export const RESPONSE_TYPE = {
  ACK: 128,
  NACK: 129,
};

export const NAK_ERROR_CODES = {
  FailErrno: 2,
  EOF: 6,
  FileExists: 8,
  FileNotFound: 10,
};

export const NAK_ERROR_NAMES = {
  0: "None",
  1: "Fail",
  2: "FailErrno",
  3: "InvalidDataSize",
  4: "InvalidSession",
  5: "NoSessionsAvailable",
  6: "EOF",
  7: "UnknownCommand",
  8: "FileExists",
  9: "FileProtected",
  10: "FileNotFound",
};

export const FTP_OPCODES = {
  TERMINATE_SESSION: 1,
  RESET_SESSIONS: 2,
  LIST_DIRECTORY: 3,
  OPEN_FILE_RO: 4,
  READ_FILE: 5,
  CREATE_FILE: 6,
  WRITE_FILE: 7,
  REMOVE_FILE: 8,
  CREATE_DIRECTORY: 9,
  CALC_FILE_CRC32: 14,
};
