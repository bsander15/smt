import React, { useRef, useState, useEffect } from "react";
import { styled } from "@mui/material/styles/index.js";
import { useTreeItem2 } from "@mui/x-tree-view/useTreeItem2/index.js";
import {
  TreeItem2Root,
  TreeItem2Content,
  TreeItem2IconContainer,
  TreeItem2Label,
} from "@mui/x-tree-view/TreeItem2/index.js";
import { TreeItem2Provider } from "@mui/x-tree-view/TreeItem2Provider/index.js";
import { animated, useSpring } from "@react-spring/web";
import Collapse from "@mui/material/Collapse/index.js";
import Typography from "@mui/material/Typography/index.js";
import Tooltip, { tooltipClasses } from "@mui/material/Tooltip/index.js";
import { FaRegFileAlt, FaRegFolder, FaRegFolderOpen } from "react-icons/fa";

// Styled components
const StyledTreeItemRoot = styled(TreeItem2Root)(({ theme }) => ({
  color: theme.palette.text.primary,
  position: "relative",
  // Apply indentation to direct child ul elements
  [`& > ul`]: {
    marginLeft: theme.spacing(1.5), // Adjust the indentation here
  },
}));

const CustomTreeItemContent = styled(TreeItem2Content)(({ theme }) => ({
  borderRadius: theme.spacing(0.5),
  padding: theme.spacing(0.5, 1),
  marginBottom: theme.spacing(0.5),
  color: "rgb(229 231 235)",
  "&:hover": {
    backgroundColor: "rgb(31 41 55)",
  },
  "&.Mui-selected": {
    backgroundColor: "rgb(31 41 55)",
    color: "#ff4f00",
  },
}));

const StyledTreeItemLabelText = styled(Typography)({
  flexGrow: 1,
  fontWeight: "inherit",
  display: "block",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

const AnimatedCollapse = animated(Collapse);

function TransitionComponent(props) {
  const style = useSpring({
    to: {
      opacity: props.in ? 1 : 0,
      transform: `translate3d(0,${props.in ? 0 : 20}px,0)`,
    },
  });

  return <AnimatedCollapse style={style} {...props} />;
}

// Custom Tooltip styling
const CustomTooltip = styled(({ className, ...props }) => (
  <Tooltip
    {...props}
    classes={{ popper: className }}
    arrow
    placement="bottom"
    disableInteractive
  />
))(({ theme }) => ({
  [`& .${tooltipClasses.arrow}`]: {
    color: "rgb(55 65 81)",
  },
  [`& .${tooltipClasses.tooltip}`]: {
    backgroundColor: "rgb(55 65 81)",
    color: "rgb(229 231 235)",
    fontSize: theme.typography.pxToRem(12),
    fontWeight: 500,
    padding: theme.spacing(1),
    borderRadius: theme.spacing(0.5),
  },
}));

// Helper function to get the appropriate icon
const getIcon = (children, expanded) => {
  if (children) {
    return expanded ? FaRegFolderOpen : FaRegFolder;
  } else {
    return FaRegFileAlt;
  }
};

const CustomTreeItem = React.forwardRef(function CustomTreeItem(props, ref) {
  const { itemId, label, onContextMenu, children, ...other } = props;

  const {
    getRootProps,
    getContentProps,
    getIconContainerProps,
    getLabelProps,
    getGroupTransitionProps,
    status,
  } = useTreeItem2({
    itemId,
    label,
    children,
    rootRef: ref,
  });

  // Get the icon based on whether the item is expanded
  const IconComponent = getIcon(children, status.expanded);

  // Handle right-click for context menu
  const handleContextMenu = (event) => {
    event.preventDefault();
    if (onContextMenu) {
      onContextMenu(event, itemId, label);
    }
  };

  // Ref and state for detecting text truncation
  const labelRef = useRef(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useEffect(() => {
    const labelElement = labelRef.current;
    if (!labelElement) return;

    const checkTruncation = () => {
      const { scrollWidth, clientWidth } = labelElement;
      setIsTruncated(scrollWidth > clientWidth);
    };

    // Check truncation on mount and when label changes
    checkTruncation();

    // Re-check truncation on window resize
    window.addEventListener("resize", checkTruncation);

    return () => {
      window.removeEventListener("resize", checkTruncation);
    };
  }, [label]);

  // The label content, wrapped in Tooltip conditionally
  const labelContent = (
    <StyledTreeItemLabelText ref={labelRef}>{label}</StyledTreeItemLabelText>
  );

  return (
    <TreeItem2Provider itemId={itemId}>
      <StyledTreeItemRoot {...getRootProps(other)}>
        <CustomTreeItemContent
          {...getContentProps({
            className: `content ${status.expanded ? "Mui-expanded" : ""} ${
              status.selected ? "Mui-selected" : ""
            } ${status.focused ? "Mui-focused" : ""} ${
              status.disabled ? "Mui-disabled" : ""
            }`,
          })}
          onContextMenu={handleContextMenu}
        >
          <TreeItem2IconContainer {...getIconContainerProps()}>
            <IconComponent
              className={status.selected ? "text-rf-orange" : "text-gray-200"}
            />
          </TreeItem2IconContainer>
          <TreeItem2Label {...getLabelProps()}>
            {isTruncated ? (
              <CustomTooltip title={label}>{labelContent}</CustomTooltip>
            ) : (
              labelContent
            )}
          </TreeItem2Label>
        </CustomTreeItemContent>
        {children && (
          <TransitionComponent {...getGroupTransitionProps()}>
            {children}
          </TransitionComponent>
        )}
      </StyledTreeItemRoot>
    </TreeItem2Provider>
  );
});

export default CustomTreeItem;
