import React from "react";
import { styled } from "@mui/material/styles/index.js";
import Tooltip, { tooltipClasses } from "@mui/material/Tooltip/index.js";

const CustomTooltip = styled(({ className, ...props }) => (
  <Tooltip {...props} classes={{ popper: className }} arrow />
))(({ theme }) => ({
  [`& .${tooltipClasses.tooltip}`]: {
    backgroundColor: "rgb(55 65 81)", 
    color: "rgb(229 231 235)", 
    fontSize: theme.typography.pxToRem(12),
    fontWeight: 500,
    padding: theme.spacing(1),
    borderRadius: theme.spacing(0.5),
    boxShadow: theme.shadows[1],
  },
  [`& .${tooltipClasses.arrow}`]: {
    color: "rgb(55 65 81)",
  },
}));

export default CustomTooltip;
