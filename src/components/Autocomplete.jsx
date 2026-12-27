import {
  Autocomplete as MuiAutocomplete,
  Avatar,
  Chip,
  ListItem,
  ListItemIcon,
  ListItemText,
  TextField,
} from '@mui/material';

const ICON_SIZE = 24;

const Icon = ({ src }) => <img src={src} alt="" width={ICON_SIZE} height={ICON_SIZE} />;

const renderOption = (props, option) => {
  const { key, ...optionProps } = props;

  return (
    <ListItem
      key={key}
      {...optionProps}
      sx={{ opacity: option.disabled ? 0.4 : 1 }}
    >
      <ListItemIcon>
        <Icon src={option?.icon} />
      </ListItemIcon>
      <ListItemText primary={option?.name ?? ''} />
    </ListItem>
  );
};

export const Autocomplete = ({ options, valueId, label, onChange, ...props }) => {
  const value = options.find((option) => option.id === valueId);
  return (
    <MuiAutocomplete
      {...props}
      options={options}
      getOptionLabel={(option) => option?.name ?? ''}
      value={value ?? null}
      onChange={(_, option) => onChange(option?.id ?? null)}
      renderOption={renderOption}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps?.input,
              startAdornment: value && <Icon src={value.icon} />,
            },
          }}
        />
      )}
    />
  );
};

export const MultiAutocomplete = ({
  options,
  value,
  label,
  onChange,
  getOptionKey = (option) => option.id,
  getChipLabel = (option) => option.bonus,
  ...props
}) => {
  return (
    <MuiAutocomplete
      {...props}
      multiple
      options={options}
      getOptionLabel={(option) => option?.name ?? ''}
      isOptionEqualToValue={(option, val) => getOptionKey(option) === getOptionKey(val)}
      value={value}
      onChange={(_, newValue) => onChange(newValue)}
      renderOption={renderOption}
      renderValue={(tagValue, getTagProps) => tagValue.map((option, index) => {
        const { key, ...tagProps } = getTagProps({ index });
        return (
          <Chip
            key={key}
            avatar={<Avatar src={option.icon} />}
            label={getChipLabel(option)}
            {...tagProps}
          />
        );
      })}
      renderInput={(params) => <TextField {...params} label={label} />}
    />
  );
};
