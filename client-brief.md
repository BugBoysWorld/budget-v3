# Email from CIO

#new-product-request · 2 days ago

Hey team,

We need an application that will help us track both our **budget** and **contracts** year over year.

As you know we are going to be coming up to budget season in a few months and we need to get good handle on our current budget.  Need to **review our current contracts**, to find out which ones are expiring in the next 18 months.

I would love to see the some of this functionality built into the system:

- Contracts
    - Vendor
    - Product
    - Description
    - Effective and Expiration Dates (term)
    - Description 
    - Notes
    - contract number

- Budget
    - Depratment
    - Year
    - Line Items in the budget
        - Vendor
        - Product or Service
        - Cost Center #
        - GL Account #
        - Opex or Capex
        - linking to a contract where applicable
        - budget amount by month
        - category (from a predefine list)

- Invocies / expenses entry
    - for budgeted items
        - need to link to a line item
        - 
    - for unbudgeted items
        - capex or opex
        - vendor
        - product / servicde
        - category (from a predefined list)

    - for both budgeted and unbudgeted
        - linked to a budget
        - amount
        - invoice date
        - internal invoice #
        - vendor invoice #
        - description

- reports / charts
    - budget vs actual 
        - overall
        - by month
        - by line item
        - by category

- dashboard
    - should show the following values
        - Total Allocated
        - Total spent (both budgeted and unbudgeted)
        - graph / chart
            - total budgeted vs total spend
            - current month budgeted vs total spend
            - prior month budgeted vs total spend

- other things to consider
    - not all budget line items will have a monthly invoice.  some of the invoices will be amoritized. this amoritization may be across multiple years.  monthly amoritization should be considered as acutal spent for the month.
    - since contracts and therefore invoices can span multiple years, will need a way to track the remaining amount in future budgets.
    - need the ability to reconcile each month.  
    - this application should be a multi-tenant and the same user could be in different tenates.
    - user roles should be defined not by set roles but by functionality in the application.

    
git repo: https://github.com/BugBoysWorld/budget-v3.git

Tim
